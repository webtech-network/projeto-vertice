export const BENTO_COLUMNS = 4;
export const COMPACT_BENTO_COLUMNS = 1;

// Duas meias linhas representam um quadrado. Só a faixa horizontal usa meia linha.
export const BENTO_SIZES = {
  half: { w: 1, h: 1, label: 'Meio quadrado horizontal' },
  square: { w: 1, h: 2, label: 'Um quadrado' },
  horizontal: { w: 2, h: 2, label: 'Dois quadrados na horizontal' },
  vertical: { w: 1, h: 4, label: 'Dois quadrados na vertical' },
  large: { w: 2, h: 4, label: 'Quatro quadrados' },
};

const counters = ['activeCourses', 'totalStudents', 'pendingMessages', 'pendingCount'];
const agendaCards = ['first', 'second', 'notices'];
const standardSizes = ['square', 'horizontal', 'vertical'];

export function widgetSizes(id, role) {
  if (counters.includes(id)) return ['half', 'square'];
  if (agendaCards.includes(id)) return ['half', ...standardSizes];
  if (id === 'calendar' || (id === 'wide' && role === 'student')) {
    return [...standardSizes, 'large'];
  }
  return standardSizes;
}

export function widgetSize(id, role, sizes) {
  const preferred = sizes?.[id];
  if (widgetSizes(id, role).includes(preferred)) return preferred;
  if (id === 'calendar') return 'large';
  if (id === 'notices') return 'vertical';
  if (id === 'wide') return 'horizontal';
  if (counters.includes(id)) return 'half';
  return 'square';
}

export function readWidgetLayout(stored) {
  if (!stored || typeof stored !== 'object') return {};
  if (stored.version === 2) {
    return {
      sizes: stored.sizes,
      wide: Array.isArray(stored.wide) ? stored.wide : [],
      compact: Array.isArray(stored.compact) ? stored.compact : [],
    };
  }

  // Conserva a ordem da grade anterior quando converte as dimensões livres.
  const fromPositions = (view) =>
    Object.entries(view ?? {})
      .filter(([, bounds]) => Number.isFinite(bounds?.x) && Number.isFinite(bounds?.y))
      .sort(([, a], [, b]) => a.y - b.y || a.x - b.x)
      .map(([id]) => id);
  return { wide: fromPositions(stored.wide), compact: fromPositions(stored.compact) };
}

export function orderedWidgets(ids, order, compact) {
  const defaultOrder = [...ids];
  if (compact && defaultOrder.includes('notices') && defaultOrder.includes('wide')) {
    defaultOrder[ids.indexOf('notices')] = 'wide';
    defaultOrder[ids.indexOf('wide')] = 'notices';
  }
  return [...new Set([...(order ?? []).filter((id) => ids.includes(id)), ...defaultOrder])];
}

export function moveWidget(order, id, target) {
  const from = order.indexOf(id);
  const to = order.indexOf(target);
  if (from === -1 || to === -1 || from === to) return order;
  const reordered = order.filter((entry) => entry !== id);
  reordered.splice(to, 0, id);
  return reordered;
}

export function packWidgetLayout(order, role, columns, sizes) {
  const cells = new Set();
  return order.map((id) => {
    let cursor = 0;
    const size = widgetSize(id, role, sizes);
    const { h } = BENTO_SIZES[size];
    const w = Math.min(BENTO_SIZES[size].w, columns);
    function cellKeys(x, y) {
      return Array.from(
        { length: w * h },
        (_, i) => (y + Math.floor(i / w)) * columns + x + (i % w),
      );
    }
    let x = cursor % columns;
    let y = Math.floor(cursor / columns);
    while (
      x + w > columns ||
      (h > 1 && y % 2 !== 0) ||
      cellKeys(x, y).some((key) => cells.has(key))
    ) {
      cursor += 1;
      x = cursor % columns;
      y = Math.floor(cursor / columns);
    }
    cellKeys(x, y).forEach((key) => cells.add(key));
    return { id, size, x, y, w, h };
  });
}

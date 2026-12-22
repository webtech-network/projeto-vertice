import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BENTO_COLUMNS,
  BENTO_SIZES,
  COMPACT_BENTO_COLUMNS,
  moveWidget,
  orderedWidgets,
  packWidgetLayout,
  readWidgetLayout,
  widgetSize,
  widgetSizes,
} from '../src/lib/dashboardWidgetLayout.js';

const ids = ['first', 'second', 'notices', 'wide', 'calendar', 'totalStudents', 'shortcuts'];

test('somente notas do aluno e calendário têm a opção de quatro quadrados', () => {
  const maxArea = 8; // Cada quadrado ocupa uma coluna por duas meias linhas.
  for (const role of ['student', 'teacher']) {
    const large = ids.filter((id) => widgetSizes(id, role).includes('large'));
    assert.deepEqual(large, role === 'student' ? ['wide', 'calendar'] : ['calendar']);
    for (const id of ids) {
      for (const choice of widgetSizes(id, role)) {
        const { w, h } = BENTO_SIZES[choice];
        assert.ok(w * h <= maxArea);
        if (h === 1) assert.equal(w, 1);
      }
    }
  }
  assert.equal(widgetSize('wide', 'teacher', { wide: 'large' }), 'horizontal');
  assert.equal(widgetSize('calendar', 'student', { calendar: 'half' }), 'large');
});

test('a grade usa células inteiras e não sobrepõe widgets de tamanhos diferentes', () => {
  const sizes = { first: 'half', second: 'half', notices: 'vertical', wide: 'large' };
  for (const columns of [BENTO_COLUMNS, COMPACT_BENTO_COLUMNS]) {
    const entries = packWidgetLayout(ids, 'student', columns, sizes);
    const cells = new Set();
    assert.deepEqual(
      entries.slice(0, 2).map(({ x, y, w, h }) => [x, y, w, h]),
      [[0, 0, 1, 1], columns === BENTO_COLUMNS ? [1, 0, 1, 1] : [0, 1, 1, 1]],
    );
    for (const { x, y, w, h } of entries) {
      assert.ok(x + w <= columns);
      if (h > 1) assert.equal(y % 2, 0);
      for (let col = x; col < x + w; col++) {
        for (let row = y; row < y + h; row++) {
          const cell = `${col}:${row}`;
          assert.ok(!cells.has(cell));
          cells.add(cell);
        }
      }
    }
  }
});

test('arrastar sobre um cartão muda a ordem mantendo o tamanho de cada peça', () => {
  const moved = moveWidget(ids, 'first', 'notices');
  const sizes = { first: 'half', notices: 'vertical' };
  assert.deepEqual(moved.slice(0, 3), ['second', 'notices', 'first']);
  assert.equal(
    packWidgetLayout(moved, 'student', BENTO_COLUMNS, sizes).find((entry) => entry.id === 'first')
      .size,
    'half',
  );
  assert.equal(moveWidget(ids, 'first', 'first'), ids);
});

test('preferências anteriores preservam a ordem e formatos novos são lidos por perfil', () => {
  const previous = readWidgetLayout({
    wide: { first: { x: 0, y: 4 }, second: { x: 0, y: 1 } },
    compact: { first: { x: 0, y: 0 }, second: { x: 0, y: 3 } },
  });
  assert.deepEqual(previous, { wide: ['second', 'first'], compact: ['first', 'second'] });
  assert.deepEqual(
    orderedWidgets(ids, ['second', 'second', 'unknown', 'first'], false).slice(0, 3),
    ['second', 'first', 'notices'],
  );
  const current = readWidgetLayout({
    version: 2,
    wide: ['second', 'first'],
    sizes: { first: 'half' },
  });
  assert.equal(widgetSize('first', 'student', current.sizes), 'half');
  assert.deepEqual(current.wide, ['second', 'first']);
});

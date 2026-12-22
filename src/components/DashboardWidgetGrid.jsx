'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Grip } from 'lucide-react';
import {
  BENTO_COLUMNS,
  COMPACT_BENTO_COLUMNS,
  moveWidget,
  orderedWidgets,
  packWidgetLayout,
} from '@/lib/dashboardWidgetLayout';

const compactQuery = '(max-width: 900px)';

function subscribeToViewport(listener) {
  const media = window.matchMedia(compactQuery);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

function getViewport() {
  return window.matchMedia(compactQuery).matches ? 'compact' : 'wide';
}

function placementStyle({ x, y, w, h }) {
  return {
    '--widget-column': x + 1,
    '--widget-row': y + 1,
    '--widget-width': w,
    '--widget-height': h,
  };
}

const arrowDirections = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 };

export default function DashboardWidgetGrid({
  role,
  labels,
  widgets,
  preferences,
  editing,
  onSaveOrder,
  onCloseEditor,
}) {
  const viewport = useSyncExternalStore(subscribeToViewport, getViewport, () => 'wide');
  const compact = viewport === 'compact';
  const columns = compact ? COMPACT_BENTO_COLUMNS : BENTO_COLUMNS;
  const [draft, setDraft] = useState({});
  const [preview, setPreview] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const grid = useRef(null);
  const gesture = useRef(null);
  const order = orderedWidgets(
    Object.keys(widgets),
    draft[viewport] ?? preferences[viewport],
    compact,
  );
  const layout = packWidgetLayout(order, role, columns, preferences.sizes);
  const displayed = editing ? layout : [...layout].sort((a, b) => a.y - b.y || a.x - b.x);
  const moving = preview?.viewport === viewport ? preview : null;

  useEffect(
    () => () => {
      if (gesture.current) cancelAnimationFrame(gesture.current.frame);
    },
    [],
  );

  function finishEditing(save) {
    if (save) onSaveOrder(draft);
    setDraft({});
    setAnnouncement('');
    onCloseEditor();
  }

  function reportMove(next, id) {
    setAnnouncement(`${labels[id]}, posição ${next.indexOf(id) + 1} de ${next.length}.`);
  }

  function showPreview(active) {
    const dx = active.clientX - active.startX;
    const dy = active.clientY - active.startY + window.scrollY - active.scrollY;
    if (Math.hypot(dx, dy) < 7) {
      active.next = active.order;
      setPreview(null);
      return;
    }

    const rect = grid.current.getBoundingClientRect();
    const col = (active.clientX - rect.left) / active.columnStep;
    const row = (active.clientY - rect.top) / active.rowStep;
    let target = active.id;
    let distance = Infinity;
    for (const item of active.layout) {
      const x = Math.max(item.x - col, col - item.x - item.w, 0) * active.columnStep;
      const y = Math.max(item.y - row, row - item.y - item.h, 0) * active.rowStep;
      if (Math.hypot(x, y) < distance) {
        target = item.id;
        distance = Math.hypot(x, y);
      }
    }

    active.next = moveWidget(active.order, active.id, target);
    const placement = packWidgetLayout(active.next, role, active.columns, preferences.sizes).find(
      (item) => item.id === active.id,
    );
    setPreview({ id: active.id, viewport: active.viewport, dx: compact ? 0 : dx, dy, placement });
  }

  function scrollDuringGesture() {
    const active = gesture.current;
    if (!active) return;
    const edge = 64;
    const distance =
      active.clientY < edge
        ? active.clientY - edge
        : Math.max(0, active.clientY - (window.innerHeight - edge));
    if (distance) {
      const before = window.scrollY;
      window.scrollBy(0, Math.max(-18, Math.min(distance / 4, 18)));
      if (before !== window.scrollY) showPreview(active);
    }
    active.frame = requestAnimationFrame(scrollDuringGesture);
  }

  function startGesture(event, id) {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const rect = grid.current.getBoundingClientRect();
    const css = getComputedStyle(grid.current);
    const active = {
      id,
      viewport,
      columns,
      layout,
      order,
      next: order,
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      scrollY: window.scrollY,
      columnStep: (rect.width + parseFloat(css.columnGap)) / columns,
      rowStep: parseFloat(css.gridAutoRows) + parseFloat(css.rowGap),
    };
    grid.current.setPointerCapture(event.pointerId);
    gesture.current = active;
    active.frame = requestAnimationFrame(scrollDuringGesture);
  }

  function moveGesture(event) {
    const active = gesture.current;
    if (active?.pointerId !== event.pointerId) return;
    active.clientX = event.clientX;
    active.clientY = event.clientY;
    showPreview(active);
  }

  function finishGesture(event) {
    const active = gesture.current;
    if (active?.pointerId !== event.pointerId) return;
    cancelAnimationFrame(active.frame);
    gesture.current = null;
    setPreview(null);
    if (event.type === 'pointerup' && active.next !== active.order) {
      setDraft((current) => ({ ...current, [active.viewport]: active.next }));
      reportMove(active.next, active.id);
    }
  }

  function handleKeyboard(event, id) {
    const direction = arrowDirections[event.key];
    if (!direction) return;
    event.preventDefault();
    const next = moveWidget(order, id, order[order.indexOf(id) + direction]);
    if (next === order) return;
    setDraft((current) => ({ ...current, [viewport]: next }));
    reportMove(next, id);
    requestAnimationFrame(() => {
      grid.current?.querySelector(`[data-widget="${id}"] .bento-widget-handle`)?.focus();
    });
  }

  if (!layout.length && !editing) return null;

  return (
    <div className="bento-dashboard-widgets" data-dashboard-role={role}>
      {editing && (
        <div className="bento-edit-toolbar">
          <h2>Organizar widgets</h2>
          <p id="bento-edit-instructions">
            Arraste pela alça ou use as setas do teclado para reordenar. Escolha o tamanho no
            catálogo.
          </p>
          <p className="sr-only" role="status">
            {announcement}
          </p>
        </div>
      )}
      <div
        ref={grid}
        className="bento-widget-grid"
        data-viewport={viewport}
        data-editing={editing || undefined}
        onPointerMove={moveGesture}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
        onLostPointerCapture={finishGesture}
      >
        {moving && (
          <div
            aria-hidden="true"
            className="bento-drop-preview"
            style={placementStyle(moving.placement)}
          />
        )}
        {displayed.map((entry) => {
          const { id, size } = entry;
          const dragging = moving?.id === id;
          return (
            <div
              key={id}
              className="bento-widget-slot"
              data-widget={id}
              data-size={size}
              data-moving={dragging || undefined}
              style={placementStyle(entry)}
            >
              <div
                className="bento-widget-surface"
                style={
                  dragging
                    ? { transform: `translate3d(${moving.dx}px, ${moving.dy}px, 0)` }
                    : undefined
                }
              >
                {editing && (
                  <button
                    type="button"
                    className="bento-widget-handle"
                    aria-label={`Mover ${labels[id]}`}
                    aria-describedby="bento-edit-instructions"
                    onPointerDown={(event) => startGesture(event, id)}
                    onKeyDown={(event) => handleKeyboard(event, id)}
                  >
                    <Grip size={18} aria-hidden="true" />
                  </button>
                )}
                <div className="bento-widget-content">{widgets[id]}</div>
              </div>
            </div>
          );
        })}
      </div>
      {editing && (
        <div className="bento-edit-actions">
          <button type="button" className="btn btn-secondary" onClick={() => finishEditing(false)}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={() => finishEditing(true)}>
            Salvar layout
          </button>
        </div>
      )}
    </div>
  );
}

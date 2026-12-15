'use client';

import { useCallback, useRef, useState } from 'react';

const MIN_W = 48;

/**
 * Larguras de coluna (px) redimensionáveis. `defaults` = { chave: largura }; o que o usuário
 * arrastou fica em estado local (some ao sair da aba). `reset(chave)` volta ao padrão.
 */
export function useColumnWidths(defaults) {
  const [over, setOver] = useState({});
  const widthOf = (key) => over[key] ?? defaults[key];
  const setWidth = useCallback((key, w) => setOver((p) => ({ ...p, [key]: Math.max(MIN_W, Math.round(w)) })), []);
  const reset = useCallback(
    (key) =>
      setOver((p) => {
        const { [key]: _drop, ...rest } = p;
        return rest;
      }),
    [],
  );
  const resetAll = useCallback(() => setOver({}), []);
  return { widthOf, setWidth, reset, resetAll };
}

/**
 * Alça de redimensionamento no canto direito de um cabeçalho. Mouse/toque (arrastar), teclado
 * (← → ajustam 12 px) e duplo clique para voltar ao padrão.
 */
export function ResizeHandle({ label, width, onResize, onReset }) {
  const start = useRef(null);
  function down(e) {
    e.preventDefault();
    e.stopPropagation();
    start.current = { x: e.clientX, w: width };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (!start.current) return;
    onResize(start.current.w + (e.clientX - start.current.x));
  }
  function up(e) {
    start.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  }
  function key(e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      onResize(width + (e.key === 'ArrowRight' ? 12 : -12));
    }
  }
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={`Redimensionar a coluna ${label}`}
      tabIndex={0}
      className="gr-rz"
      title="Arraste para redimensionar (duplo clique restaura)"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      onDoubleClick={onReset}
      onClick={(e) => e.stopPropagation()}
    />
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2, X } from 'lucide-react';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

// Lightbox (modal sobre a página, em portal no <body>) das estatísticas gerais da aba Notas.
// Fecha pelo botão X, pelo clique no fundo ou com Esc; o botão de ampliar alterna entre o
// tamanho padrão e a tela cheia (zoom). Prende o Tab dentro do diálogo, trava a rolagem da
// página e devolve o foco a quem abriu (o chamador usa `returnFocusRef`).
export default function GradesStatsDialog({ title, onClose, returnFocusRef, headerExtra, children }) {
  const [maximized, setMaximized] = useState(false);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const returnTo = returnFocusRef?.current;

    function onKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      returnTo?.focus?.();
    };
  }, [returnFocusRef]);

  return createPortal(
    <div
      className="modal-backdrop gr-lightbox-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={`gr-lightbox${maximized ? ' is-max' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="gr-lightbox-head">
          <h2>{title}</h2>
          {headerExtra}
          <button
            type="button"
            className="modal-close"
            onClick={() => setMaximized((v) => !v)}
            aria-pressed={maximized}
            aria-label={maximized ? 'Restaurar tamanho' : 'Maximizar'}
            title={maximized ? 'Restaurar tamanho' : 'Maximizar (zoom)'}
          >
            {maximized ? <Minimize2 size={18} strokeWidth={1.8} /> : <Maximize2 size={18} strokeWidth={1.8} />}
          </button>
          <button ref={closeRef} type="button" className="modal-close" onClick={onClose} aria-label="Fechar" title="Fechar">
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>
        <div className="gr-lightbox-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

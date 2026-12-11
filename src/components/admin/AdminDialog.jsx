'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// <dialog> nativo com showModal(): prende o foco, fecha com Esc e o devolve ao
// elemento de origem, o que o Modal.jsx genérico não faz.
export default function AdminDialog({ title, onClose, busy = false, wide = false, children, actions }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`admin-dialog${wide ? ' is-wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="modal-header">
        <h2>{title}</h2>
        <button type="button" className="modal-close" onClick={onClose} disabled={busy} aria-label="Fechar">
          <X size={18} strokeWidth={1.8} />
        </button>
      </div>
      <div className="modal-body">
        {children}
        <div className="admin-dialog-actions">{actions}</div>
      </div>
    </dialog>
  );
}

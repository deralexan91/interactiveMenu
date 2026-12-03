import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';

/** Native <dialog> modal (focus trap + Escape). Renders children only while open. */
export default function Modal({ open, title, onClose, children, footer, size = 'md' }) {
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="modal-title"
      className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-hidden rounded-xl bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40 ${
        size === 'lg' ? 'max-w-2xl' : 'max-w-lg'
      }`}
    >
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          <header className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 id="modal-title" className="text-base font-semibold">{title}</h2>
            <button type="button" onClick={onClose} className="btn-ghost -mr-2 p-2" aria-label="Cerrar">
              <Icon name="close" size={18} />
            </button>
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <footer className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

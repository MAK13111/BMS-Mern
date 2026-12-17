import { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import './Modal.css';

/**
 * Accessible Modal dialog with size presets, sticky header/footer, and Esc handling.
 */
function Modal({
  open = false,
  onClose,
  title,
  size = 'md',
  busy = false,
  footer = null,
  children,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div
      className="bms-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`bms-modal bms-modal--${size}`}
      >
        <div className="bms-modal__header">
          <h2 id={titleId} className="bms-modal__title">
            {title}
          </h2>
          <button
            type="button"
            className="bms-modal__close"
            onClick={() => !busy && onClose?.()}
            disabled={busy}
            aria-label="Close dialog"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="bms-modal__body">{children}</div>
        {footer ? <div className="bms-modal__footer">{footer}</div> : null}
      </div>
    </div>
  );
}

export default Modal;

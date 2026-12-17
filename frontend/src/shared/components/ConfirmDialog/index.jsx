import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from '../Button/index.jsx';
import Modal from '../Modal/index.jsx';
import './ConfirmDialog.css';

/**
 * Destructive confirmation dialog (440px) with impact summary, optional block notice,
 * and optional acknowledgment checkbox for irreversible overwrite operations.
 */
function ConfirmDialog({
  open = false,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = '',
  impacts = [],
  blockedReason = '',
  requireAcknowledge = false,
  acknowledgeLabel = 'I understand existing records will be overwritten',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
}) {
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (!open) {
      setAcknowledged(false);
    }
  }, [open]);

  const confirmDisabled = Boolean(blockedReason) || (requireAcknowledge && !acknowledged);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="confirm"
      busy={loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          {!blockedReason ? (
            <Button
              variant="danger"
              onClick={onConfirm}
              loading={loading}
              disabled={confirmDisabled}
            >
              {confirmLabel}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="bms-confirm__header">
        <span className="bms-confirm__icon" aria-hidden="true">
          <AlertTriangle size={20} />
        </span>
        <div>
          {message ? <p className="bms-confirm__message">{message}</p> : null}
          {impacts.length > 0 ? (
            <ul className="bms-confirm__impacts">
              {impacts.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {blockedReason ? (
        <div className="bms-confirm__blocked" role="alert">
          {blockedReason}
        </div>
      ) : null}

      {!blockedReason && requireAcknowledge ? (
        <label className="bms-confirm__ack">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
          />
          <span>{acknowledgeLabel}</span>
        </label>
      ) : null}
    </Modal>
  );
}

export default ConfirmDialog;

import { Inbox } from 'lucide-react';
import Button from '../Button/index.jsx';
import './EmptyState.css';

/**
 * Centered empty state container with icon, explanation, and at most one primary CTA.
 */
function EmptyState({
  icon = null,
  title = 'No records found',
  description = '',
  actionLabel = '',
  onAction = null,
  className = '',
}) {
  return (
    <div className={['bms-empty', className].filter(Boolean).join(' ')}>
      <div className="bms-empty__icon" aria-hidden="true">
        {icon || <Inbox size={28} strokeWidth={1.75} />}
      </div>
      <h3 className="bms-empty__title">{title}</h3>
      {description ? <p className="bms-empty__desc">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export default EmptyState;

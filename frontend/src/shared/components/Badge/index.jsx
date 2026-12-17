import './Badge.css';

const VARIANT_MAP = {
  paid: 'paid',
  partial: 'partial',
  pending: 'pending',
  overdue: 'overdue',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'info',
  primary: 'primary',
  neutral: 'neutral',
  cash: 'paid',
  online: 'info',
  split: 'warning',
  admin: 'primary',
  staff: 'neutral',
  deleted: 'danger',
};

/**
 * Semantic Badge / StatusChip with color + text + leading dot redundancy.
 */
export function Badge({ children, variant = 'neutral', showDot = true, icon = null, className = '' }) {
  const key = String(variant).toLowerCase();
  const resolvedVariant = VARIANT_MAP[key] || 'neutral';

  return (
    <span className={['bms-badge', `bms-badge--${resolvedVariant}`, className].filter(Boolean).join(' ')}>
      {icon ? (
        <span aria-hidden="true">{icon}</span>
      ) : showDot ? (
        <span className="bms-badge__dot" aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </span>
  );
}

export const StatusChip = Badge;
export default Badge;

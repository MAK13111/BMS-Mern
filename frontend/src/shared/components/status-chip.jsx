import { CircleCheck, CircleDashed, Clock3, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

const TONES = {
  success: { wrap: 'border-emerald-200/80 bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  warning: { wrap: 'border-amber-200/80 bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  neutral: { wrap: 'border-slate-200 bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
  danger: { wrap: 'border-red-200/80 bg-red-50 text-red-700', dot: 'bg-red-500' },
  info: { wrap: 'border-sky-200/80 bg-sky-50 text-sky-700', dot: 'bg-sky-500' },
  brand: { wrap: 'border-brand-200/80 bg-brand-50 text-brand-800', dot: 'bg-brand-500' },
  sand: { wrap: 'border-sand-200/80 bg-sand-50 text-sand-800', dot: 'bg-sand-500' },
};

const STATUS_TONE = {
  paid: 'success',
  partial: 'warning',
  pending: 'neutral',
  unpaid: 'neutral',
  overdue: 'danger',
  completed: 'success',
  active: 'success',
  inactive: 'neutral',
  deactivated: 'danger',
  credit: 'neutral',
  cash: 'success',
  online: 'info',
  split: 'brand',
  'old data': 'sand',
  'in stock': 'success',
  'low stock': 'warning',
  'out of stock': 'danger',
  borrow: 'sand',
  admin: 'brand',
  staff: 'neutral',
};

const STATUS_DOT = {
  paid: 'check',
  completed: 'check',
  partial: 'clock',
  pending: 'clock',
  overdue: 'alert',
};

export function statusToneFor(status) {
  return STATUS_TONE[String(status || '').trim().toLowerCase()] ?? 'neutral';
}

/** Calm status chip: Paid green, Partial amber, Pending blue-grey, Overdue red. */
export function StatusChip({ status, tone, size = 'sm', dot = true, icon, className }) {
  const label = String(status ?? '');
  const resolvedTone = tone ?? statusToneFor(label);
  const styles = TONES[resolvedTone] || TONES.neutral;
  const dotStyle = STATUS_DOT[label.trim().toLowerCase()];

  return (
    <span
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold leading-none',
        size === 'sm' ? 'h-6 px-2.5 text-[11px]' : 'h-7 px-3 text-xs',
        styles.wrap,
        className
      )}
    >
      {icon ? (
        icon
      ) : dot ? (
        dotStyle === 'check' ? (
          <CircleCheck className="size-3" strokeWidth={2.4} aria-hidden="true" />
        ) : dotStyle === 'clock' ? (
          <Clock3 className="size-3" strokeWidth={2.4} aria-hidden="true" />
        ) : dotStyle === 'alert' ? (
          <TriangleAlert className="size-3" strokeWidth={2.4} aria-hidden="true" />
        ) : dotStyle === 'solid' ? (
          <CircleDashed className="size-2" strokeWidth={3} aria-hidden="true" />
        ) : (
          <span className={cn('size-1.5 rounded-full', styles.dot)} aria-hidden="true" />
        )
      ) : null}
      {label}
    </span>
  );
}

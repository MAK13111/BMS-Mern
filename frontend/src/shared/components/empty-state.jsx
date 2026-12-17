import { Inbox } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

const TONE_STYLES = {
  default: 'bg-canvas text-ink-soft ring-line',
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  error: 'bg-red-50 text-red-600 ring-red-100 dark:text-red-400',
  warning: 'bg-amber-50 text-amber-700 ring-amber-100',
};

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  secondaryAction,
  tone = 'default',
  compact = false,
  className,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'px-4 py-7' : 'px-6 py-12 sm:py-16',
        className
      )}
    >
      <div className="relative mb-4">
        <span
          className="absolute inset-0 -m-2 rounded-[22px] border border-dashed border-line"
          aria-hidden="true"
        />
        <span
          className={cn(
            'relative flex size-14 items-center justify-center rounded-2xl ring-1',
            compact && 'size-12 rounded-xl',
            TONE_STYLES[tone] || TONE_STYLES.default
          )}
        >
          <Icon className={cn('size-6', compact && 'size-5')} strokeWidth={1.8} aria-hidden="true" />
        </span>
      </div>
      <h3 className="font-display text-[15px] font-bold tracking-[-0.015em] text-ink">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-muted">{description}</p>
      ) : null}
      {action || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

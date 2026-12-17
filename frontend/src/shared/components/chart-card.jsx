import { cn } from '@/shared/lib/utils';

export function ChartCard({
  title,
  subtitle,
  actions,
  children,
  footer,
  className,
  contentClassName,
}) {
  return (
    <section className={cn('card-surface flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[15.5px] font-bold tracking-[-0.02em] text-ink">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      <div className={cn('mt-5 min-h-0 flex-1', contentClassName)}>{children}</div>
      {footer ? <div className="mt-4 border-t border-line/80 pt-3.5">{footer}</div> : null}
    </section>
  );
}

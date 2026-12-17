import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Skeleton } from '@/shared/ui/skeleton';

const TONES = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  sand: 'bg-sand-50 text-sand-700 ring-sand-200/80',
  clay: 'bg-clay-50 text-clay-700 ring-clay-200/80',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
};

export function KpiCard({
  title,
  value,
  icon: Icon,
  tone = 'brand',
  trend,
  hint,
  footnote,
  loading = false,
  className,
}) {
  if (loading) {
    return (
      <div className={cn('card-surface min-h-[148px] p-4 sm:p-5', className)}>
        <div className="flex items-start justify-between">
          <Skeleton className="size-10 rounded-xl" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
        <Skeleton className="mt-5 h-3 w-24" />
        <Skeleton className="mt-2.5 h-7 w-36" />
        <Skeleton className="mt-3 h-2.5 w-28" />
      </div>
    );
  }

  const isUp = (trend?.value ?? 0) > 0;
  const isFlat = (trend?.value ?? 0) === 0;
  const higherIsBetter = trend?.higherIsBetter ?? true;
  const isGood = isFlat ? null : isUp === higherIsBetter;
  const TrendIcon = isFlat ? Minus : isUp ? ArrowUpRight : ArrowDownRight;

  return (
    <article
      className={cn(
        'card-surface group relative isolate flex min-h-[148px] flex-col overflow-hidden p-4 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_16px_34px_-24px_rgba(15,122,104,0.35)] sm:p-5',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl ring-1',
            TONES[tone] || TONES.brand
          )}
        >
          {Icon ? <Icon className="size-[18px]" strokeWidth={2} aria-hidden="true" /> : null}
        </span>
        {trend ? (
          <span
            className={cn(
              'tnum inline-flex h-6 shrink-0 items-center gap-0.5 rounded-full px-2 text-[11px] font-bold',
              isGood === null
                ? 'bg-slate-100 text-slate-600'
                : isGood
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-600 dark:text-red-400'
            )}
          >
            <TrendIcon className="size-3" strokeWidth={2.6} aria-hidden="true" />
            {!isFlat ? `${Math.abs(trend.value).toFixed(1)}%` : '0.0%'}
          </span>
        ) : null}
      </div>

      <p className="mt-4 text-[12px] font-semibold tracking-[0.01em] text-muted">{title}</p>
      <p className="tnum mt-1 font-display text-[22px] font-bold leading-tight tracking-[-0.035em] text-ink 2xl:text-[24px]">
        {value}
      </p>

      {trend || hint ? (
        <p className="mt-2.5 text-[11px] leading-snug text-muted">
          {trend ? (
            <span className="font-medium text-ink-soft">{trend.label ?? 'vs previous period'}</span>
          ) : (
            hint
          )}
        </p>
      ) : null}
      {footnote ? <p className="mt-1 text-[11px] leading-snug text-muted">{footnote}</p> : null}
    </article>
  );
}

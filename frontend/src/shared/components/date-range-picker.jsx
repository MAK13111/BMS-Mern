import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { cn, formatDate, toISODate } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';

export const DATE_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'last-month', label: 'Last Month' },
  { value: 'all', label: 'All Time' },
];

const PRESET_LABELS = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  'last-month': 'Last Month',
  all: 'All Time',
  custom: 'Custom range',
};

export function getPresetRange(preset) {
  const now = new Date();
  const today = toISODate(now);
  let from = today;

  if (preset === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekday = start.getDay();
    start.setDate(start.getDate() - (weekday === 0 ? 6 : weekday - 1));
    from = toISODate(start);
  } else if (preset === 'month') {
    from = toISODate(new Date(now.getFullYear(), now.getMonth(), 1));
  } else if (preset === 'last-month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { preset, from: toISODate(start), to: toISODate(end), label: 'Last Month' };
  } else if (preset === 'all') {
    from = '2025-04-01';
  }

  return { preset, from, to: today, label: PRESET_LABELS[preset] || PRESET_LABELS.month };
}

export function describeRange(from, to) {
  if (!from || !to) return 'Select dates';
  if (from === to) return formatDate(from, { day: 'numeric', month: 'short', year: 'numeric' });
  const a = new Date(`${from}T00:00:00`);
  const b = new Date(`${to}T00:00:00`);
  if (a.getFullYear() === b.getFullYear()) {
    if (a.getMonth() === b.getMonth()) {
      return `${String(a.getDate()).padStart(2, '0')}–${formatDate(to, { day: '2-digit', month: 'short', year: 'numeric' })}`;
    }
    return `${formatDate(from, { day: '2-digit', month: 'short' })} – ${formatDate(to, { day: '2-digit', month: 'short', year: 'numeric' })}`;
  }
  return `${formatDate(from)} – ${formatDate(to)}`;
}

export function DateRangePicker({
  value,
  onChange,
  align = 'start',
  className,
  triggerClassName,
}) {
  const safeValue = value?.from ? value : getPresetRange('month');
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(safeValue.from);
  const [draftTo, setDraftTo] = useState(safeValue.to);
  const [error, setError] = useState('');

  function handleOpenChange(next) {
    setOpen(next);
    if (next) {
      setDraftFrom(safeValue.from);
      setDraftTo(safeValue.to);
      setError('');
    }
  }

  function choosePreset(preset) {
    onChange?.(getPresetRange(preset));
    setOpen(false);
  }

  function applyCustom() {
    if (!draftFrom || !draftTo) {
      setError('Choose both a start and an end date.');
      return;
    }
    if (draftFrom > draftTo) {
      setError('The start date must be on or before the end date.');
      return;
    }
    onChange?.({ preset: 'custom', from: draftFrom, to: draftTo, label: 'Custom range' });
    setOpen(false);
  }

  return (
    <div className={cn('w-full sm:w-auto', className)}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'inline-flex h-11 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 text-left shadow-[0_1px_2px_rgba(19,35,31,0.03)] transition-[border-color,box-shadow] hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 sm:min-w-[228px]',
              triggerClassName
            )}
            aria-label={`Period: ${safeValue.label}, ${describeRange(safeValue.from, safeValue.to)}. Change period`}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-50 text-brand-700">
              <CalendarDays className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-bold leading-4 text-ink">
                {safeValue.label}
              </span>
              <span className="tnum block truncate text-[10.5px] font-medium leading-4 text-muted">
                {describeRange(safeValue.from, safeValue.to)}
              </span>
            </span>
            <ChevronDown
              className={cn('size-4 shrink-0 text-muted transition-transform', open && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
        </PopoverTrigger>
        <PopoverContent align={align} className="w-[min(340px,calc(100vw-1.5rem))] p-4">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">
            Quick presets
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {DATE_PRESETS.map((preset) => {
              const active = safeValue.preset === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => choosePreset(preset.value)}
                  className={cn(
                    'flex h-9 items-center justify-between rounded-[10px] border px-3 text-left text-[12.5px] font-semibold transition-colors',
                    active
                      ? 'border-brand-200 bg-brand-50 text-brand-800'
                      : 'border-transparent bg-canvas/70 text-ink-soft hover:border-line hover:bg-surface hover:text-ink'
                  )}
                >
                  {preset.label}
                  {active ? (
                    <Check className="size-3.5 text-brand-600" strokeWidth={2.6} aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setDraftFrom(safeValue.from);
                setDraftTo(safeValue.to);
                setError('');
              }}
              className={cn(
                'flex h-9 items-center justify-between rounded-[10px] border px-3 text-left text-[12.5px] font-semibold transition-colors',
                safeValue.preset === 'custom'
                  ? 'border-brand-200 bg-brand-50 text-brand-800'
                  : 'border-transparent bg-canvas/70 text-ink-soft hover:border-line hover:bg-surface hover:text-ink'
              )}
            >
              Custom
              {safeValue.preset === 'custom' ? (
                <Check className="size-3.5 text-brand-600" strokeWidth={2.6} aria-hidden="true" />
              ) : null}
            </button>
          </div>

          <div className="my-4 h-px bg-line" />

          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">
            Custom range
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-semibold text-ink-soft">From</span>
              <input
                type="date"
                value={draftFrom}
                max={draftTo || undefined}
                onChange={(event) => {
                  setDraftFrom(event.target.value);
                  setError('');
                }}
                className="h-10 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink focus:border-brand-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/12"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-semibold text-ink-soft">To</span>
              <input
                type="date"
                value={draftTo}
                min={draftFrom || undefined}
                onChange={(event) => {
                  setDraftTo(event.target.value);
                  setError('');
                }}
                className="h-10 w-full rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink focus:border-brand-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/12"
              />
            </label>
          </div>
          {error ? (
            <p role="alert" className="mt-2 text-[11.5px] font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
          <Button className="mt-3.5 w-full" size="sm" onClick={applyCustom}>
            Apply custom range
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  );
}

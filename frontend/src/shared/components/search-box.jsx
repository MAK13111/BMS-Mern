import { Search, X } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export function SearchBox({
  value,
  onChange,
  onClear,
  placeholder = 'Search…',
  size = 'default',
  className,
  wrapperClassName,
  'aria-label': ariaLabel = placeholder,
  ...props
}) {
  const height =
    size === 'sm'
      ? 'h-9 rounded-[10px] text-[13px]'
      : size === 'lg'
        ? 'h-12 rounded-xl text-sm'
        : 'h-11 rounded-xl text-sm';

  return (
    <div className={cn('relative w-full', wrapperClassName)}>
      <Search
        className={cn(
          'pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted',
          size === 'sm' ? 'left-3 size-3.5' : 'left-3.5 size-4'
        )}
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn(
          'w-full border border-line bg-surface font-medium text-ink shadow-[0_1px_1px_rgba(19,35,31,0.02)] transition-[border-color,box-shadow] placeholder:font-normal placeholder:text-slate-400 hover:border-line-strong focus:border-brand-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/12 [&::-webkit-search-cancel-button]:appearance-none',
          size === 'sm' ? 'pl-8.5 pr-8' : 'pl-10 pr-10',
          height,
          className
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange('');
            onClear?.();
          }}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

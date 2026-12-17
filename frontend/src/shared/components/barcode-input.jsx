import { CornerDownLeft, ScanLine } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/** Large, auto-focusable scan target. Barcode scanners type the code then send Enter. */
export function BarcodeInput({
  value,
  onChange,
  onSubmit,
  inputRef,
  placeholder = 'Scan barcode or type item code…',
  autoFocus = false,
  disabled = false,
  className,
  inputClassName,
  'aria-label': ariaLabel = 'Scan barcode or enter item code',
}) {
  return (
    <div className={cn('group relative', className)}>
      <ScanLine
        className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-brand-600 transition-transform group-focus-within:scale-110"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onSubmit(value);
          }
        }}
        placeholder={placeholder}
        autoFocus={autoFocus}
        disabled={disabled}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="done"
        aria-label={ariaLabel}
        className={cn(
          'h-14 w-full rounded-2xl border-2 border-brand-200 bg-brand-50/45 pl-12 pr-24 font-mono text-[16px] font-semibold tracking-[0.02em] text-ink shadow-[inset_0_1px_2px_rgba(19,35,31,0.03)] transition-[border-color,box-shadow,background-color] placeholder:font-sans placeholder:text-[13.5px] placeholder:font-medium placeholder:tracking-normal placeholder:text-muted hover:border-brand-300 focus:border-brand-500 focus:bg-surface focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/15 disabled:cursor-not-allowed disabled:opacity-60 sm:text-[17px]',
          inputClassName
        )}
      />
      <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 font-sans text-[10.5px] font-bold text-muted shadow-sm sm:inline-flex">
        Enter
        <CornerDownLeft className="size-3" aria-hidden="true" />
      </kbd>
    </div>
  );
}

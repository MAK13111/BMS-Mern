import { cn } from '@/shared/lib/utils';

export function Input({ className, type = 'text', ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-ink shadow-[0_1px_1px_rgba(19,35,31,0.02)] transition-[border-color,box-shadow,background-color] duration-150 placeholder:font-normal placeholder:text-slate-400 hover:border-line-strong focus:border-brand-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/12 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted aria-[invalid=true]:border-red-400 aria-[invalid=true]:focus-visible:ring-red-500/10',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-24 w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-sm font-medium text-ink shadow-[0_1px_1px_rgba(19,35,31,0.02)] transition-[border-color,box-shadow] duration-150 placeholder:font-normal placeholder:text-slate-400 hover:border-line-strong focus:border-brand-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/12 disabled:cursor-not-allowed disabled:bg-canvas aria-[invalid=true]:border-red-400',
        className
      )}
      {...props}
    />
  );
}

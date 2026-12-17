import { cn } from '@/shared/lib/utils';

export function PageHeader({ title, description, eyebrow, actions, className, children }) {
  return (
    <header
      className={cn('flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between', className)}
    >
      <div className="min-w-0 max-w-2xl">
        {eyebrow ? (
          <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-700">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-[25px] font-bold leading-tight tracking-[-0.035em] text-ink sm:text-[29px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
      ) : null}
      {children}
    </header>
  );
}

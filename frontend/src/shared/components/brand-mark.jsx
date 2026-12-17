import { cn } from '@/shared/lib/utils';

export function BrandMark({ size = 'md', className }) {
  const dimensions = {
    sm: 'size-8 rounded-[10px] text-[15px]',
    md: 'size-10 rounded-xl text-lg',
    lg: 'size-12 rounded-[14px] text-[22px]',
  }[size];

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center bg-brand-600 font-display font-extrabold leading-none text-white shadow-[0_10px_20px_-10px_rgba(15,122,104,0.8)] ring-1 ring-white/15',
        dimensions,
        className
      )}
      aria-hidden="true"
    >
      V
      <span className="absolute bottom-[18%] right-[18%] size-[18%] rounded-full bg-sand-300" />
    </span>
  );
}

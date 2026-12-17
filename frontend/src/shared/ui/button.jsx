import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/45 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-brand-600 text-white shadow-[0_10px_20px_-12px_rgba(15,122,104,0.9)] hover:bg-brand-700 active:bg-brand-800 dark:hover:bg-brand-600 dark:hover:brightness-110 dark:active:bg-brand-600',
        secondary:
          'border border-brand-100 bg-brand-50 text-brand-800 hover:border-brand-200 hover:bg-brand-100',
        outline: 'border border-line bg-surface text-ink hover:border-line-strong hover:bg-canvas',
        ghost: 'text-ink-soft hover:bg-canvas hover:text-ink',
        subtle: 'bg-canvas text-ink-soft hover:bg-line hover:text-ink',
        danger:
          'bg-red-600 text-white shadow-[0_10px_20px_-12px_rgba(220,38,38,0.9)] hover:bg-red-700 active:bg-red-800 dark:hover:bg-red-600 dark:hover:brightness-110 dark:active:bg-red-600',
        'danger-soft':
          'border border-red-100 bg-red-50 text-red-700 hover:border-red-200 hover:bg-red-100',
        dark: 'bg-ink text-white hover:bg-ink-soft dark:bg-brand-600 dark:hover:bg-brand-600 dark:hover:brightness-110',
      },
      size: {
        xs: 'h-8 rounded-lg px-2.5 text-xs',
        sm: 'h-9 rounded-[10px] px-3 text-xs',
        default: 'h-10 px-4',
        md: 'h-10 px-4',
        lg: 'h-12 rounded-[14px] px-5 text-sm',
        xl: 'h-14 rounded-2xl px-5 text-[15px]',
        icon: 'size-10 p-0',
        iconSm: 'size-8 rounded-[10px] p-0',
        iconLg: 'size-11 rounded-xl p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  children,
  disabled,
  type = 'button',
  ...props
}) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="button"
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...(asChild ? {} : { type, disabled: disabled || loading })}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </Comp>
  );
}

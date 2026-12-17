import { cn } from '@/shared/lib/utils';

export function Skeleton({ className, ...props }) {
  return <div aria-hidden="true" className={cn('skeleton-sheen rounded-lg', className)} {...props} />;
}

import { cn } from '@/lib/utils';

/** Shimmering placeholder block. */
export function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return <div aria-hidden className={cn('skeleton', className)} {...props} />;
}

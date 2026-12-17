import * as React from 'react';
import { Slider as SliderPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

/** Single-thumb slider with keyboard support, adapted from shadcn/ui (MIT). */
export function Slider({ className, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
  return (
    <SliderPrimitive.Root
      className={cn('relative flex w-full touch-none select-none items-center py-2', className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-sunk">
        <SliderPrimitive.Range className="absolute h-full bg-intaglio" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={props['aria-label']}
        className="block size-4 rounded-full border-2 border-intaglio bg-plate shadow-plate transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2"
      />
    </SliderPrimitive.Root>
  );
}

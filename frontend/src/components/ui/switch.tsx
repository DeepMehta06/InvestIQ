import * as React from 'react';
import { Switch as SwitchPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

/** On/off switch, adapted from shadcn/ui (MIT). */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-rule-strong bg-sunk transition-colors data-[state=checked]:border-intaglio data-[state=checked]:bg-intaglio disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-3.5 translate-x-0.5 rounded-full bg-plate shadow transition-transform data-[state=checked]:translate-x-[1.1rem]" />
    </SwitchPrimitive.Root>
  );
}

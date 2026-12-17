import * as React from 'react';
import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-intaglio text-on-intaglio hover:bg-intaglio/90 disabled:bg-intaglio/45 disabled:opacity-100',
        secondary: 'border border-rule-strong bg-plate text-ink hover:border-intaglio hover:bg-tint',
        ghost: 'text-ink-2 hover:bg-tint hover:text-ink',
        quiet: 'text-intaglio underline-offset-4 hover:underline',
        danger: 'border border-loss/40 bg-plate text-loss hover:bg-negative-dim',
      },
      size: {
        sm: 'h-8 px-3 text-small [&_svg]:size-3.5',
        md: 'h-9 px-4 text-body [&_svg]:size-4',
        lg: 'h-11 px-5 text-base [&_svg]:size-4',
        icon: 'size-9 [&_svg]:size-4',
        'icon-sm': 'size-8 [&_svg]:size-4',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ComponentProps<'button'>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (for example a router Link) with button styling. */
  asChild?: boolean;
}

/** InvestIQ button, adapted from shadcn/ui (MIT). */
export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

import * as React from 'react';
import { Command as CommandPrimitive } from 'cmdk';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog';

/** Command palette in a dialog, adapted from shadcn/ui (MIT). */
export function CommandDialog({
  children,
  ...props
}: React.ComponentProps<typeof Dialog> & { children: React.ReactNode }) {
  return (
    <Dialog {...props}>
      <DialogContent className="top-[18%] max-w-xl translate-y-0 overflow-hidden p-0" showClose={false}>
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <DialogDescription className="sr-only">Jump to a page or run an action</DialogDescription>
        <CommandPrimitive className="flex flex-col [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-small [&_[cmdk-group-heading]]:text-ink-2">
          {children}
        </CommandPrimitive>
      </DialogContent>
    </Dialog>
  );
}

export function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex items-center gap-2 border-b border-rule px-4">
      <Search className="size-4 shrink-0 text-ink-2" />
      <CommandPrimitive.Input
        className={cn(
          'h-12 w-full bg-transparent text-base text-ink outline-none placeholder:text-ink-3',
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn('max-h-80 overflow-y-auto overflow-x-hidden p-1', className)}
      {...props}
    />
  );
}

export function CommandEmpty(props: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty className="py-8 text-center text-body text-ink-2" {...props} />;
}

export const CommandGroup = CommandPrimitive.Group;

export function CommandItem({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        'flex cursor-default select-none items-center gap-3 rounded px-2 py-2 text-body text-ink outline-none data-[disabled=true]:opacity-50 data-[selected=true]:bg-tint [&_svg]:size-4 [&_svg]:text-ink-2',
        className,
      )}
      {...props}
    />
  );
}

import * as React from 'react';
import { cn } from '@/lib/utils';

interface FieldProps {
  /** Visible label text */
  label: string;
  /** Id of the control the label points at */
  htmlFor: string;
  /** Validation message shown under the control */
  error?: string;
  /** Helper text shown under the control when there is no error */
  hint?: React.ReactNode;
  /** Extra element aligned to the right of the label, e.g. a link */
  aside?: React.ReactNode;
  /** The control itself */
  children: React.ReactNode;
  /** Extra classes for the wrapper */
  className?: string;
}

/** Label, control, and an error or hint wired for screen readers. */
export function Field({ label, htmlFor, error, hint, aside, children, className }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-small font-medium text-ink">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-small text-loss">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-small text-ink-2">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn('field h-10', className)} {...props} />;
  },
);

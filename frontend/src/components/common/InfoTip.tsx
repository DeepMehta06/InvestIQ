import { useId, useState } from 'react';
import { CircleHelp } from 'lucide-react';

interface InfoTipProps {
  /** Accessible name for the help button, e.g. "What is the Sharpe ratio?" */
  label: string;
  /** Plain-language explanation shown in the popover */
  children: React.ReactNode;
  /** Which edge of the button the popover lines up with */
  align?: 'start' | 'end';
  /** Stretch the popover across the nearest positioned parent instead of the button, so narrow panels cannot clip it */
  fullWidth?: boolean;
}

/**
 * Small help button that reveals a plain-language explanation on hover, focus,
 * or tap. Escape closes it. Used next to every control and result that a
 * first-time user might not understand.
 */
export default function InfoTip({
  label,
  children,
  align = 'start',
  fullWidth = false,
}: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const tipId = useId();

  return (
    <span
      className={fullWidth ? 'inline-flex' : 'relative inline-flex'}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? tipId : undefined}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
        }}
        className="text-secondary hover:text-primary focus-visible:text-primary rounded-full
          focus:outline-none focus-visible:ring-1 focus-visible:ring-accent transition-colors duration-150 cursor-help"
      >
        <CircleHelp size={14} />
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className={`absolute top-full mt-1.5 z-30 rounded-lg border border-border
            bg-surface-raised p-3 text-small font-normal normal-case tracking-normal text-secondary
            leading-relaxed text-left ${
              fullWidth
                ? 'left-0 right-0'
                : `w-64 max-w-[calc(100vw-2rem)] ${align === 'end' ? 'right-0' : 'left-0'}`
            }`}
        >
          {children}
        </span>
      )}
    </span>
  );
}

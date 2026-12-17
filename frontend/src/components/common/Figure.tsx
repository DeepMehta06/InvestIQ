import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import InfoTip from './InfoTip';
import { cn } from '@/lib/utils';

interface FigureProps {
  /** Plain name of the quantity */
  label: string;
  /** Formatted value */
  value: string;
  /** Tone: gain and loss add an arrow so colour is not the only cue */
  tone?: 'neutral' | 'gain' | 'loss';
  /** One-line meaning under the value */
  hint?: string;
  /** Long explanation behind a help button */
  help?: React.ReactNode;
  /** Spoken value for screen readers, e.g. "14.7 percent" */
  spoken?: string;
  /** Larger figure for headline metrics */
  size?: 'md' | 'lg';
}

/** A labelled metric, set like a printed figure: label, value, meaning. */
export default function Figure({ label, value, tone = 'neutral', hint, help, spoken, size = 'md' }: FigureProps) {
  const Arrow = tone === 'gain' ? ArrowUpRight : tone === 'loss' ? ArrowDownRight : null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-1.5 text-small text-ink-2">
        <span className="truncate">{label}</span>
        {help && <InfoTip label={`What is ${label}?`}>{help}</InfoTip>}
      </div>
      <div
        className={cn(
          'flex items-center gap-1 font-mono font-medium leading-none',
          size === 'lg' ? 'text-[1.75rem]' : 'text-value',
          tone === 'gain' ? 'text-gain' : tone === 'loss' ? 'text-loss' : 'text-ink',
        )}
        aria-label={spoken ? `${label}: ${spoken}` : undefined}
      >
        {Arrow && <Arrow className="size-4 shrink-0" aria-hidden />}
        <span>{value}</span>
      </div>
      {hint && <p className="text-small text-ink-2">{hint}</p>}
    </div>
  );
}

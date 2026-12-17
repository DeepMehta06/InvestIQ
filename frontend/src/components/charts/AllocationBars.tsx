import { pct } from '@/utils/format';
import { cn } from '@/lib/utils';

interface AllocationBarsProps {
  /** Ticker to weight */
  weights: Record<string, number>;
  /** Optional second weight set drawn as a hairline marker for comparison */
  compare?: Record<string, number>;
  /** Label of the comparison set, e.g. "Equal weight" */
  compareLabel?: string;
  /** Hide holdings below half a percent */
  hideZero?: boolean;
  /** Extra classes */
  className?: string;
}

/** Horizontal weight bars, largest first, with exact percentages. */
export default function AllocationBars({
  weights,
  compare,
  compareLabel,
  hideZero = false,
  className,
}: AllocationBarsProps) {
  const rows = Object.entries(weights)
    .filter(([, w]) => !hideZero || w >= 0.005)
    .sort(([, a], [, b]) => b - a);
  const max = Math.max(...rows.map(([, w]) => w), ...(compare ? Object.values(compare) : [0]), 0.0001);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <ul className="flex flex-col gap-1.5">
        {rows.map(([ticker, w]) => (
          <li key={ticker} className="grid grid-cols-[4.75rem_minmax(0,1fr)_3.5rem] items-center gap-3">
            <span className="truncate font-serial text-small text-ink" title={ticker}>
              {ticker}
            </span>
            <span className="relative h-3 rounded-sm bg-sunk">
              <span
                className={cn('absolute inset-y-0 left-0 rounded-sm', w < 0.005 ? 'bg-rule-strong' : 'bg-intaglio')}
                style={{ width: `${(w / max) * 100}%` }}
              />
              {compare && compare[ticker] !== undefined && (
                <span
                  aria-hidden
                  className="absolute -inset-y-1 w-px bg-bronze"
                  style={{ left: `${(compare[ticker] / max) * 100}%` }}
                />
              )}
            </span>
            <span className={cn('text-right font-mono text-body', w < 0.005 ? 'text-ink-3' : 'text-ink')}>
              {pct(w, 1)}
            </span>
          </li>
        ))}
      </ul>
      {compare && compareLabel && (
        <p className="flex items-center gap-2 text-small text-ink-2">
          <span aria-hidden className="h-3 w-px bg-bronze" /> {compareLabel}
        </p>
      )}
    </div>
  );
}

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface CorrelationHeatmapProps {
  /** Asset symbols in matrix order */
  tickers: string[];
  /** Square matrix of values */
  matrix: (number | null)[][];
  /** 'correlation' uses a fixed -1 to 1 diverging scale; 'covariance' scales to the largest entry */
  mode?: 'correlation' | 'covariance';
}

function cellStyle(value: number, scale: number): React.CSSProperties {
  const t = Math.max(-1, Math.min(1, value / scale));
  const alpha = Math.abs(t) * 0.92;
  const channel = t >= 0 ? 'var(--intaglio)' : 'var(--loss)';
  return { backgroundColor: `rgb(${channel} / ${alpha.toFixed(3)})` };
}

/**
 * Matrix of pairwise co-movement. Positive values are ink green, negative are
 * rust; the number is always printed so colour is never the only cue.
 */
export default function CorrelationHeatmap({ tickers, matrix, mode = 'correlation' }: CorrelationHeatmapProps) {
  const [hover, setHover] = useState<[number, number] | null>(null);
  const flat = matrix.flat().filter((v): v is number => v !== null);
  const scale = mode === 'correlation' ? 1 : Math.max(...flat.map(Math.abs), 1e-9);
  const fmt = (v: number) => (mode === 'correlation' ? v.toFixed(2) : (v * 100).toFixed(2));
  const n = tickers.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-[2px] text-small">
          <caption className="sr-only">
            {mode === 'correlation' ? 'Correlation' : 'Annualised covariance, in percent squared'} between each pair of assets
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sr-only">Asset</th>
              {tickers.map((t, j) => (
                <th
                  key={t}
                  scope="col"
                  className={cn('px-1 pb-1 text-center font-serial text-micro font-normal', hover?.[1] === j ? 'text-ink' : 'text-ink-2')}
                >
                  <span className="inline-block max-w-[4.5rem] truncate align-bottom">{t}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={tickers[i]}>
                <th
                  scope="row"
                  className={cn('pr-2 text-right font-serial text-micro font-normal', hover?.[0] === i ? 'text-ink' : 'text-ink-2')}
                >
                  <span className="inline-block max-w-[5rem] truncate align-middle">{tickers[i]}</span>
                </th>
                {row.map((v, j) => {
                  const strong = v !== null && Math.abs(v / scale) > 0.55;
                  return (
                    <td
                      key={j}
                      onMouseEnter={() => setHover([i, j])}
                      onMouseLeave={() => setHover(null)}
                      className={cn(
                        'h-11 rounded-sm text-center font-mono transition-shadow',
                        n > 8 ? 'w-11 text-micro' : 'w-14 text-small',
                        strong ? 'text-paper' : 'text-ink',
                        hover && (hover[0] === i || hover[1] === j) && 'ring-1 ring-inset ring-ink/30',
                      )}
                      style={v === null ? undefined : cellStyle(v, scale)}
                      title={v === null ? 'n/a' : `${tickers[i]} with ${tickers[j]}: ${fmt(v)}`}
                    >
                      {v === null ? 'n/a' : fmt(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3 text-small text-ink-2">
        <span>{mode === 'correlation' ? '−1 opposite' : 'negative'}</span>
        <span aria-hidden className="h-2 w-40 rounded-full bg-[linear-gradient(90deg,rgb(var(--loss)),rgb(var(--plate)),rgb(var(--intaglio)))]" />
        <span>{mode === 'correlation' ? '+1 together' : 'largest'}</span>
      </div>
    </div>
  );
}

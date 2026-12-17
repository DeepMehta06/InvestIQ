import { pct } from '@/utils/format';
import type { RiskContribution } from '@/types';

interface RiskContributionBarsProps {
  /** Euler risk contributions from the backend */
  rows: RiskContribution[];
}

/**
 * Each asset's share of the money against its share of the risk. When risk
 * share exceeds money share, that holding is riskier than its size suggests.
 */
export default function RiskContributionBars({ rows }: RiskContributionBarsProps) {
  const sorted = [...rows].filter((r) => r.weight >= 0.0005).sort((a, b) => b.share - a.share);
  const max = Math.max(...sorted.map((r) => Math.max(r.share, r.weight)), 0.0001);
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2.5">
        {sorted.map((r) => (
          <li key={r.ticker} className="grid grid-cols-[4.75rem_minmax(0,1fr)_5.75rem] items-center gap-3">
            <span className="truncate font-serial text-small text-ink">{r.ticker}</span>
            <span className="flex flex-col gap-1">
              <span className="h-2 rounded-sm bg-sunk">
                <span className="block h-full rounded-sm bg-engraving" style={{ width: `${(r.weight / max) * 100}%` }} />
              </span>
              <span className="h-2 rounded-sm bg-sunk">
                <span className="block h-full rounded-sm bg-loss/80" style={{ width: `${(r.share / max) * 100}%` }} />
              </span>
            </span>
            <span className="text-right text-small leading-tight">
              <span className="block font-mono text-ink-2">{pct(r.weight, 1)}</span>
              <span className="block font-mono text-ink">{pct(r.share, 1)}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-2">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-4 rounded-sm bg-engraving" /> Share of money</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-4 rounded-sm bg-loss/80" /> Share of risk</span>
      </div>
    </div>
  );
}

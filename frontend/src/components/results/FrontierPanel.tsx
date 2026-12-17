import { useMemo, useState } from 'react';
import ChartFrame from '../charts/ChartFrame';
import FrontierChart, { FrontierLegend, thinFrontier, type FrontierDatum } from '../charts/FrontierChart';
import AllocationBars from '../charts/AllocationBars';
import { Button } from '../ui/button';
import { pct, ratio } from '@/utils/format';
import type { PortfolioResult } from '@/types';

interface FrontierPanelProps {
  /** Result with frontier and special points */
  result: PortfolioResult;
}

/** The efficient frontier with an inspector for any clicked portfolio. */
export default function FrontierPanel({ result }: FrontierPanelProps) {
  const { data } = result;
  const thinned = useMemo(() => thinFrontier(result.frontier), [result.frontier]);
  const [selected, setSelected] = useState<FrontierDatum | null>(null);
  const shown = selected ?? {
    label: 'Your optimized portfolio',
    vol: result.metrics.volatility,
    ret: result.metrics.expected_return,
    sharpe: result.metrics.sharpe_ratio,
    weights: result.weights,
    kind: 'portfolio' as const,
  };

  const step = (dir: -1 | 1) => {
    const i = selected?.index ?? thinned.length - 1;
    const next = Math.max(0, Math.min(thinned.length - 1, i + dir));
    const p = thinned[next];
    setSelected({ vol: p.volatility, ret: p.expected_return, sharpe: p.sharpe, kind: 'frontier', label: `Efficient portfolio ${next + 1} of ${thinned.length}`, index: next, weights: p.weights });
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <ChartFrame
        title="Efficient frontier: expected return against volatility"
        sample="in_sample"
        description={`Efficient frontier of ${result.frontier.length} portfolios from ${pct(thinned[0]?.volatility ?? 0, 1)} to ${pct(thinned[thinned.length - 1]?.volatility ?? 0, 1)} volatility. Your portfolio sits at ${pct(result.metrics.volatility, 1)} volatility and ${pct(result.metrics.expected_return, 1)} expected return.`}
        caption="Each point on the line is the lowest-risk mix for its level of expected return. Points below the line are reachable but wasteful. Expected returns are estimates, so the true frontier is uncertain."
        actions={
          <div className="flex gap-1">
            <Button variant="secondary" size="sm" onClick={() => step(-1)} aria-label="Previous frontier portfolio">Less risk</Button>
            <Button variant="secondary" size="sm" onClick={() => step(1)} aria-label="Next frontier portfolio">More risk</Button>
          </div>
        }
      >
        <FrontierChart
          frontier={result.frontier}
          maxSharpe={data.max_sharpe_point}
          minVariance={data.min_variance_point}
          portfolio={result.metrics}
          portfolioWeights={result.weights}
          assets={result.details.assets}
          onSelect={setSelected}
          selectedIndex={selected?.index ?? null}
        />
        <div className="mt-2">
          <FrontierLegend />
        </div>
      </ChartFrame>

      <section className="plate flex flex-col gap-4 p-4 sm:p-5" aria-live="polite" aria-labelledby="inspect-heading">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="inspect-heading" className="text-subheading text-ink">{shown.label}</h3>
            <p className="text-small text-ink-2">Click the line, or use the buttons, to inspect any efficient mix.</p>
          </div>
          {selected && (
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
              Back to yours
            </Button>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-3">
          <div>
            <dt className="text-small text-ink-2">Return</dt>
            <dd className="font-mono text-value text-ink">{pct(shown.ret, 1)}</dd>
          </div>
          <div>
            <dt className="text-small text-ink-2">Volatility</dt>
            <dd className="font-mono text-value text-ink">{pct(shown.vol, 1)}</dd>
          </div>
          <div>
            <dt className="text-small text-ink-2">Sharpe</dt>
            <dd className="font-mono text-value text-ink">{ratio(shown.sharpe)}</dd>
          </div>
        </dl>
        {shown.weights && <AllocationBars weights={shown.weights} hideZero />}
      </section>
    </div>
  );
}

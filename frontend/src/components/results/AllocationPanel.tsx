import AllocationBars from '../charts/AllocationBars';
import ChartFrame from '../charts/ChartFrame';
import { concentration, pct, signedPct } from '@/utils/format';
import type { PortfolioResult } from '@/types';

interface AllocationPanelProps {
  /** Result whose weights to show */
  result: PortfolioResult;
}

/** Weights as bars with an equal-weight reference, concentration measures and the full table. */
export default function AllocationPanel({ result }: AllocationPanelProps) {
  const n = Object.keys(result.weights).length;
  const equal = Object.fromEntries(Object.keys(result.weights).map((t) => [t, 1 / n]));
  const c = concentration(result.weights);
  const rows = [...result.details.assets].sort((a, b) => b.weight - a.weight);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <ChartFrame
        title="Share of money in each asset"
        description={`Allocation across ${n} assets. Largest is ${pct(c.largest, 1)}.`}
        caption="The bronze tick marks an equal split, for comparison. Long-only and fully invested: weights are between 0% and 100% and add up to 100%."
      >
        <AllocationBars weights={result.weights} compare={equal} compareLabel={`Equal weight, ${pct(1 / n, 1)} each`} />
      </ChartFrame>

      <div className="flex flex-col gap-5">
        <section className="plate p-4 sm:p-5" aria-labelledby="conc-heading">
          <h3 id="conc-heading" className="text-subheading text-ink">Concentration</h3>
          <dl className="mt-3 grid grid-cols-3 gap-4">
            <div>
              <dt className="text-small text-ink-2">Assets held</dt>
              <dd className="font-mono text-value text-ink">
                {c.held}
                <span className="text-body text-ink-2"> of {n}</span>
              </dd>
            </div>
            <div>
              <dt className="text-small text-ink-2">Largest weight</dt>
              <dd className="font-mono text-value text-ink">{pct(c.largest, 1)}</dd>
            </div>
            <div>
              <dt className="text-small text-ink-2">Effective number</dt>
              <dd className="font-mono text-value text-ink">{c.effective.toFixed(1)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-small text-ink-2">
            Effective number is <span className="font-mono">1 / Σ w²</span> (inverse Herfindahl index): how many
            equal holdings would be as diversified. Mean-variance optimizers often concentrate; a low
            number means the result leans heavily on a few estimates.
          </p>
        </section>

        <section className="plate overflow-hidden" aria-labelledby="alloc-table">
          <h3 id="alloc-table" className="px-4 pt-4 text-subheading text-ink sm:px-5">Allocation table</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[26rem] text-body">
              <thead>
                <tr className="border-b border-rule text-left text-small text-ink-2">
                  <th scope="col" className="px-4 py-2 font-medium sm:px-5">Asset</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Weight</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Expected return</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium sm:px-5">Volatility</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.ticker} className="border-b border-rule/70 last:border-0">
                    <th scope="row" className="px-4 py-2 text-left font-serial text-small font-normal text-ink sm:px-5">{a.ticker}</th>
                    <td className="px-3 py-2 text-right font-mono text-ink">{pct(a.weight, 2)}</td>
                    <td className="px-3 py-2 text-right font-mono text-ink">{signedPct(a.expected_return, 1)}</td>
                    <td className="px-4 py-2 text-right font-mono text-ink sm:px-5">{pct(a.volatility, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

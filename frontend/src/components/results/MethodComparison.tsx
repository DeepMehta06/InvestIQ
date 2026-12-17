import { usePortfolioStore } from '@/store/usePortfolioStore';
import { pct, ratio, signedPct, STRATEGY_LABEL } from '@/utils/format';
import type { OptimizationMethod, RiskMetrics } from '@/types';
import { cn } from '@/lib/utils';

const ROWS: { key: keyof RiskMetrics; label: string; fmt: (v: number) => string; better: 'high' | 'low' }[] = [
  { key: 'expected_return', label: 'Expected return', fmt: (v) => signedPct(v, 1), better: 'high' },
  { key: 'volatility', label: 'Volatility', fmt: (v) => pct(v, 1), better: 'low' },
  { key: 'sharpe_ratio', label: 'Sharpe ratio', fmt: (v) => ratio(v), better: 'high' },
  { key: 'sortino_ratio', label: 'Sortino ratio', fmt: (v) => ratio(v), better: 'high' },
  { key: 'max_drawdown', label: 'Max drawdown', fmt: (v) => pct(v, 1), better: 'high' },
  { key: 'var_95', label: 'VaR 95%', fmt: (v) => pct(v, 2), better: 'high' },
  { key: 'cvar_95', label: 'CVaR 95%', fmt: (v) => pct(v, 2), better: 'high' },
];

const METHODS: OptimizationMethod[] = ['historical', 'ml', 'bl'];

/** Side-by-side in-sample metrics for the methods run in this session. */
export default function MethodComparison() {
  const results = usePortfolioStore((s) => s.results);
  const ran = METHODS.filter((m) => results[m]);
  if (ran.length < 2) {
    return (
      <p className="text-body text-ink-2">
        Run both Historical and ML-Enhanced on the same assets to compare them here. Black-Litterman
        is planned.
      </p>
    );
  }
  const sameInputs =
    new Set(ran.map((m) => `${results[m]!.request.assets.join(',')}|${results[m]!.request.start_date}|${results[m]!.request.end_date}|${results[m]!.request.objective}`)).size === 1;
  return (
    <div className="flex flex-col gap-3">
      {!sameInputs && (
        <p className="text-small text-bronze">
          These runs used different assets, dates or objectives, so the comparison is not like for like.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-body">
          <caption className="sr-only">In-sample metrics by method; best value in each row marked</caption>
          <thead>
            <tr className="border-b border-rule text-left text-small text-ink-2">
              <th scope="col" className="py-2 pr-4 font-medium">Metric</th>
              {METHODS.map((m) => (
                <th key={m} scope="col" className="px-3 py-2 text-right font-medium">{STRATEGY_LABEL[m]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const vals = ran.map((m) => results[m]!.metrics[row.key]);
              const best = row.better === 'high' ? Math.max(...vals) : Math.min(...vals);
              return (
                <tr key={row.key} className="border-b border-rule/70 last:border-0">
                  <th scope="row" className="py-2 pr-4 text-left font-normal text-ink-2">{row.label}</th>
                  {METHODS.map((m) => {
                    const r = results[m];
                    if (!r) return <td key={m} className="px-3 py-2 text-right text-ink-3">{m === 'bl' ? 'Planned' : 'Not run'}</td>;
                    const v = r.metrics[row.key];
                    const isBest = v === best;
                    return (
                      <td key={m} className={cn('px-3 py-2 text-right font-mono', isBest ? 'font-semibold text-ink' : 'text-ink-2')}>
                        {row.fmt(v)}
                        {isBest && <span className="sr-only"> (best)</span>}
                        {isBest && <span aria-hidden className="ml-1.5 inline-block size-1.5 rounded-full bg-bronze align-middle" />}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-small text-ink-2">
        <span aria-hidden className="mr-1 inline-block size-1.5 rounded-full bg-bronze align-middle" />Best in row. In-sample only: the method that
        fits history best is not necessarily the one that holds up on new data. Use Backtesting for that.
      </p>
    </div>
  );
}

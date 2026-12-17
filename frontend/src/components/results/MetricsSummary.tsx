import Figure from '../common/Figure';
import { pct, ratio, signedPct } from '@/utils/format';
import type { RiskMetrics } from '@/types';

interface MetricsSummaryProps {
  /** Metrics of the portfolio */
  metrics: RiskMetrics;
  /** Number of columns on wide screens */
  columns?: 4 | 7;
}

/** The headline figures of a portfolio, each with its meaning. */
export default function MetricsSummary({ metrics: m, columns = 7 }: MetricsSummaryProps) {
  return (
    <dl
      className={
        columns === 7
          ? 'grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 min-[1760px]:grid-cols-7'
          : 'grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4'
      }
    >
      <Figure
        label="Expected return"
        value={signedPct(m.expected_return, 1)}
        tone={m.expected_return >= 0 ? 'gain' : 'loss'}
        hint="Model estimate, per year"
        spoken={`${(m.expected_return * 100).toFixed(1)} percent a year`}
        help="The yearly return the estimator expects from this mix, w-transpose-mu. It is an estimate from past data, not a promise."
      />
      <Figure
        label="Volatility"
        value={pct(m.volatility, 1)}
        hint="Typical yearly swing"
        help="Standard deviation of yearly returns implied by the covariance matrix: the square root of w-transpose Sigma w."
      />
      <Figure
        label="Sharpe ratio"
        value={ratio(m.sharpe_ratio)}
        hint="Return per unit of risk"
        help="Expected return minus the risk-free rate, divided by volatility. Higher is better; it is computed on the same history used to choose the weights."
      />
      {columns === 7 && (
        <>
          <Figure
            label="Sortino ratio"
            value={ratio(m.sortino_ratio)}
            hint="Counts only bad swings"
            help="Like Sharpe, but divides by downside deviation, the spread of returns below the risk-free rate."
          />
          <Figure
            label="Max drawdown"
            value={pct(m.max_drawdown, 1)}
            tone="loss"
            hint="Worst peak-to-trough fall"
            help="The largest fall from a previous high in the history studied, holding these weights all along."
          />
          <Figure
            label="VaR 95%"
            value={pct(m.var_95, 2)}
            tone="loss"
            hint="Loss on a 1-in-20 bad day"
            help="Historical value at risk: the daily return that only 5% of days fell below."
          />
          <Figure
            label="CVaR 95%"
            value={pct(m.cvar_95, 2)}
            tone="loss"
            hint="Average of those bad days"
            help="Expected shortfall: the average daily return on the days below the VaR threshold."
          />
        </>
      )}
      {columns === 4 && (
        <Figure label="Max drawdown" value={pct(m.max_drawdown, 1)} tone="loss" hint="Worst peak-to-trough fall" />
      )}
    </dl>
  );
}

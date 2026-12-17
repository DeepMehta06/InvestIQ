import { useState } from 'react';
import ChartFrame from '../charts/ChartFrame';
import CorrelationHeatmap from '../charts/CorrelationHeatmap';
import ReturnHistogram from '../charts/ReturnHistogram';
import RiskContributionBars from '../charts/RiskContributionBars';
import TimeSeriesChart from '../charts/TimeSeriesChart';
import Notice from '../common/Notice';
import { Button } from '../ui/button';
import { pct, readableDate } from '@/utils/format';
import type { PortfolioResult } from '@/types';

interface RiskPanelProps {
  /** Result with in-sample analytics */
  result: PortfolioResult;
}

const fmtPct0 = (v: number) => pct(v, 0);
const fmtGrowth = (v: number) => `${v.toFixed(2)}x`;

/** Correlation, risk shares, return distribution, drawdown and rolling volatility. */
export default function RiskPanel({ result }: RiskPanelProps) {
  const a = result.data.analytics;
  const [matrix, setMatrix] = useState<'correlation' | 'covariance'>('correlation');
  if (!a) {
    return (
      <Notice tone="caution" title="Risk charts need a fresh run">
        This analysis was saved before risk analytics were recorded. Open it in Optimize and run it
        again to draw these charts.
      </Notice>
    );
  }
  const s = a.series;
  const d = result.details;

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 xl:grid-cols-2">
        <ChartFrame
          title={matrix === 'correlation' ? 'Correlation between assets' : 'Covariance between assets (% squared, yearly)'}
          sample="in_sample"
          description="Matrix of how each pair of assets moved together."
          caption={
            matrix === 'correlation'
              ? 'Correlation runs from -1 (always opposite) to +1 (always together). Lower correlation is what makes diversification reduce risk. Derived from the shrunk covariance the optimizer used.'
              : 'Annualised Ledoit-Wolf covariance, the Σ in the optimizer. The diagonal is each asset\u2019s variance.'
          }
          actions={
            <div role="group" aria-label="Matrix" className="flex rounded-md border border-rule p-0.5">
              {(['correlation', 'covariance'] as const).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={matrix === m ? 'primary' : 'ghost'}
                  className="h-7"
                  aria-pressed={matrix === m}
                  onClick={() => setMatrix(m)}
                >
                  {m === 'correlation' ? 'Correlation' : 'Covariance'}
                </Button>
              ))}
            </div>
          }
        >
          <CorrelationHeatmap tickers={a.tickers} matrix={matrix === 'correlation' ? a.correlation : a.covariance} mode={matrix} />
        </ChartFrame>

        <ChartFrame
          title="Where the risk comes from"
          sample="in_sample"
          description="Each asset's share of money compared with its share of portfolio volatility."
          caption={
            <>
              Euler decomposition: asset i contributes <span className="font-mono">w_i (Σw)_i / σ_p</span>, and
              the contributions add up exactly to the portfolio volatility of{' '}
              <span className="font-mono">{pct(result.metrics.volatility, 1)}</span>.
            </>
          }
        >
          <RiskContributionBars rows={a.risk_contributions} />
        </ChartFrame>
      </div>

      <ChartFrame
        title="Daily returns, value at risk and expected shortfall"
        sample="in_sample"
        description={`Histogram of ${d.trading_days} daily portfolio returns. VaR at 95% is ${pct(a.histogram.var_95, 2)}, CVaR ${pct(a.histogram.cvar_95, 2)}.`}
        caption={
          <>
            Rust bars are days at or beyond VaR: <span className="font-mono">{d.days_beyond_var}</span> of{' '}
            <span className="font-mono">{d.trading_days}</span> days. Worst day{' '}
            <span className="font-mono">{pct(d.worst_day, 2)}</span>, best day{' '}
            <span className="font-mono">{pct(d.best_day, 2)}</span>. Historical VaR assumes the future
            resembles this sample; tails can be worse.
          </>
        }
      >
        <ReturnHistogram edges={a.histogram.edges} counts={a.histogram.counts} var95={a.histogram.var_95} cvar95={a.histogram.cvar_95} />
      </ChartFrame>

      <div className="grid gap-5 xl:grid-cols-2">
        <ChartFrame
          title="Growth of 1 held with fixed weights"
          sample="in_sample"
          description="Cumulative growth of the optimized portfolio and an equal-weight basket over the fitting period."
          caption="The weights were chosen using this same history, so this comparison is not evidence of skill either way. For an honest test, use Backtesting."
        >
          <TimeSeriesChart
            dates={s.dates}
            values={{ p: s.portfolio_wealth, e: s.equal_weight_wealth }}
            series={[
              { key: 'p', label: 'Optimized', color: 1 },
              { key: 'e', label: 'Equal weight', color: 3, dashed: true },
            ]}
            format={fmtGrowth}
            reference={1}
          />
        </ChartFrame>
        <ChartFrame
          title="Drawdown from the previous high"
          sample="in_sample"
          description={`Drawdown series. Worst fall ${pct(result.metrics.max_drawdown, 1)} between ${readableDate(d.max_drawdown_peak_date)} and ${readableDate(d.max_drawdown_trough_date)}.`}
          caption={
            <>
              Worst fall <span className="font-mono">{pct(result.metrics.max_drawdown, 1)}</span>, from{' '}
              {readableDate(d.max_drawdown_peak_date)} to {readableDate(d.max_drawdown_trough_date)}.
            </>
          }
        >
          <TimeSeriesChart
            dates={s.dates}
            values={{ p: s.portfolio_drawdown, e: s.equal_weight_drawdown }}
            series={[
              { key: 'p', label: 'Optimized', color: 4, area: true },
              { key: 'e', label: 'Equal weight', color: 3, dashed: true },
            ]}
            format={fmtPct0}
            domain={['auto', 0]}
          />
        </ChartFrame>
      </div>

      <ChartFrame
        title={`Rolling ${s.rolling_window_days}-day volatility, yearly`}
        sample="in_sample"
        description="Rolling annualised volatility of the optimized and equal-weight portfolios."
        caption="Risk is not constant: the single volatility figure averages calm and turbulent stretches."
      >
        <TimeSeriesChart
          dates={s.dates}
          values={{ p: s.portfolio_rolling_vol, e: s.equal_weight_rolling_vol }}
          series={[
            { key: 'p', label: 'Optimized', color: 2 },
            { key: 'e', label: 'Equal weight', color: 3, dashed: true },
          ]}
          format={fmtPct0}
          height={240}
        />
      </ChartFrame>
    </div>
  );
}

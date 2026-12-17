import { readableDate } from '@/utils/format';
import type { PortfolioResult } from '@/types';

interface AssumptionsPanelProps {
  /** Result being qualified */
  result: PortfolioResult;
}

/** What this result assumes and what it cannot tell you, stated plainly. */
export default function AssumptionsPanel({ result }: AssumptionsPanelProps) {
  const d = result.details;
  const items: [string, string][] = [
    [
      'In-sample figures',
      `Return, volatility, Sharpe, drawdown, VaR and CVaR are measured on ${readableDate(d.period.start)} to ${readableDate(d.period.end)}, the same history the weights were chosen from. They describe the fit, not future performance.`,
    ],
    [
      'Estimates drive the result',
      'Mean-variance optimization treats expected returns as known. Small errors in them can swing the weights a lot, which is why shrinkage and blending are offered.',
    ],
    [
      'Long-only, fully invested',
      'No short selling, no leverage, no cash position. Weights are between 0% and 100% and add to 100%.',
    ],
    [
      'No costs or taxes',
      'Transaction costs, spreads, taxes and rebalancing frictions are not modelled.',
    ],
    [
      'Risk-free rate',
      `${(d.risk_free_rate * 100).toFixed(2)}% a year for every market. Assets in different currencies are mixed without conversion.`,
    ],
    ['Data source', 'Daily prices from Yahoo Finance via yfinance; availability and adjustments depend on that service.'],
    [
      'Covariance',
      'Ledoit-Wolf shrinkage covariance, annualised with 252 trading days. Correlations change over time, especially in crises.',
    ],
  ];
  if (result.mlDetails) {
    items.push([
      'ML forecast',
      'The model is scored out of sample against a naive average-month guess. Its forecast is blended with history; it is not guaranteed to improve the portfolio.',
    ]);
  }
  return (
    <section className="plate p-4 sm:p-6" aria-labelledby="assume-heading">
      <h3 id="assume-heading" className="font-display text-title text-ink">Assumptions and limitations</h3>
      <dl className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2">
        {items.map(([term, text]) => (
          <div key={term} className="border-t border-rule pt-3">
            <dt className="text-body font-semibold text-ink">{term}</dt>
            <dd className="mt-1 text-body text-ink-2">{text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-small text-ink-2">An educational research tool. Nothing here is financial advice.</p>
    </section>
  );
}

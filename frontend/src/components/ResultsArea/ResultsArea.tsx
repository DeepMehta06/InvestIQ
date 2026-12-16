import { TrendingUp, ChartNoAxesColumn } from 'lucide-react';
import MetricsRow from '../MetricsRow/MetricsRow';
import MLPanel from './MLPanel';
import ExplainPanel from './ExplainPanel';
import { usePortfolioStore } from '../../store/usePortfolioStore';

/**
 * Main results area. Handles four states:
 * - idle: short first-time guide to the three steps
 * - loading: delegated to MetricsRow skeleton
 * - error: red error banner
 * - success: MetricsRow + ML panel (ML strategy only) + worked explanation + Phase 5 chart placeholder
 */
export default function ResultsArea() {
  const { loadingState, errorMessage, activeResult, method } = usePortfolioStore();

  if (loadingState === 'idle' && !activeResult) {
    return (
      <div className="mx-auto flex h-full max-w-2xl flex-col justify-center gap-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl border border-border bg-surface-raised">
            <TrendingUp size={24} className="text-accent" />
          </div>
          <div>
            <h2 className="text-heading text-primary">
              Split your money across stocks, with the maths shown
            </h2>
            <p className="text-body text-secondary">
              Pick stocks, press Optimize, and see how much to put in each.
            </p>
          </div>
        </div>
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {[
            [
              'Choose what to study',
              'Set the dates and pick at least two stocks on the left. Search finds any listing, including Indian stocks.',
            ],
            [
              'Say what you want',
              'Pick a goal: the calmest mix, the best reward for the risk, or a return you name.',
            ],
            [
              'Press Optimize',
              'The engine looks at past prices, finds the best split of your money, and grades it. Every number comes with a step-by-step explanation.',
            ],
          ].map(([title, body], index) => (
            <li key={title} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3">
              <span className="font-mono text-body text-secondary">{index + 1}</span>
              <div>
                <p className="text-body font-semibold text-primary">{title}</p>
                <p className="text-body text-secondary">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (loadingState === 'error' && errorMessage) {
    return (
      <div className="bg-negative-dim border border-negative rounded-lg p-4 text-negative text-body flex items-start gap-3">
        <span className="mt-0.5 flex-shrink-0">⚠</span>
        <span>{errorMessage}</span>
      </div>
    );
  }

  return (
    <div>
      {loadingState === 'loading' && method === 'ml' && (
        <p role="status" className="mb-3 max-w-2xl text-body text-secondary">
          Training the model on your stocks' price history. The first run usually takes 10 to 30
          seconds; repeating the same request is much quicker.
        </p>
      )}
      <MetricsRow />
      <MLPanel />
      <ExplainPanel />
      {/* Phase 5: EfficientFrontierChart, AllocationChart, ComparisonTable */}
      <div
        className="bg-surface border border-border border-dashed rounded-lg p-12
          flex flex-col items-center justify-center gap-3 text-secondary"
      >
        <ChartNoAxesColumn size={40} className="text-muted" />
        <p className="text-body text-secondary">Charts will render here in Phase 5</p>
        <p className="text-small text-muted">
          Efficient Frontier · Allocation Bar · Strategy Comparison
        </p>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import RiskPanel from '@/components/results/RiskPanel';
import MetricsSummary from '@/components/results/MetricsSummary';
import Seal from '@/components/brand/Seal';
import { Button } from '@/components/ui/button';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { readableDate, STRATEGY_LABEL } from '@/utils/format';

/** Risk analytics for the active portfolio. */
export default function RiskAnalytics() {
  const result = usePortfolioStore((s) => s.activeResult);
  return (
    <>
      <PageHeader
        title="Risk analytics"
        lede="How the active portfolio's risk is built: which assets move together, which holdings carry the risk, and how bad the bad days were."
      />
      {!result ? (
        <EmptyState
          title="No portfolio to analyse"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/app/optimize">Run an optimization</Link>
              </Button>
              <Button variant="secondary" asChild>
                <Link to="/app/saved">Open a saved analysis</Link>
              </Button>
            </div>
          }
        >
          Risk analytics describe a specific portfolio. Run one, or reopen one you saved.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="plate flex flex-wrap items-center gap-5 p-4 sm:p-5">
            <Seal weights={result.weights} detail="mini" className="size-12" />
            <div className="min-w-0 flex-1">
              <p className="text-body font-medium text-ink">
                {STRATEGY_LABEL[result.method]} portfolio of {result.details.assets.length} assets
              </p>
              <p className="text-small text-ink-2">
                {readableDate(result.details.period.start)} to {readableDate(result.details.period.end)}
              </p>
            </div>
            <div className="w-full xl:w-auto">
              <MetricsSummary metrics={result.metrics} columns={4} />
            </div>
          </div>
          <RiskPanel result={result} />
        </div>
      )}
    </>
  );
}

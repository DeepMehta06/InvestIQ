import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Loader2, Play, Square } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import Notice from '@/components/common/Notice';
import InfoTip from '@/components/common/InfoTip';
import EmptyState from '@/components/common/EmptyState';
import Seal from '@/components/brand/Seal';
import Serial from '@/components/brand/Serial';
import AssetSelector from '@/components/ConfigPanel/AssetSelector';
import StrategyToggle from '@/components/ConfigPanel/StrategyToggle';
import ObjectiveSelector from '@/components/ConfigPanel/ObjectiveSelector';
import BlendControl from '@/components/ConfigPanel/BlendControl';
import MetricsSummary from '@/components/results/MetricsSummary';
import AllocationPanel from '@/components/results/AllocationPanel';
import FrontierPanel from '@/components/results/FrontierPanel';
import AssumptionsPanel from '@/components/results/AssumptionsPanel';
import MethodComparison from '@/components/results/MethodComparison';
import SaveAnalysisDialog from '@/components/results/SaveAnalysisDialog';
import MLPanel from '@/components/ResultsArea/MLPanel';
import ExplainPanel from '@/components/ResultsArea/ExplainPanel';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { configProblem, useOptimize } from '@/hooks/useOptimize';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { serialFor, weightsSeed } from '@/lib/guilloche';
import { exportAllocationCsv, exportJson } from '@/lib/exporters';
import { ESTIMATOR_LABEL, OBJECTIVE_LABEL, pct, readableDate, STRATEGY_LABEL } from '@/utils/format';
import type { PortfolioResult, ReturnEstimator } from '@/types';

function Section({
  title,
  help,
  children,
}: {
  title: string;
  help?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5 border-t border-rule pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-1.5">
        <h2 className="text-body font-semibold text-ink">{title}</h2>
        {help && <InfoTip label={`About ${title.toLowerCase()}`}>{help}</InfoTip>}
      </div>
      {children}
    </section>
  );
}

const ESTIMATOR_HELP: Record<ReturnEstimator, string> = {
  sample: 'Plain average of daily returns, times 252.',
  ewma: 'Recent days count more (63-day half-life).',
  shrinkage: 'Averages pulled toward a common grand mean, by a data-driven amount.',
};

/** Configuration form for an optimization run. */
function ConfigForm() {
  const s = usePortfolioStore();
  const { runOptimization, cancel } = useOptimize();
  const loading = s.loadingState === 'loading';
  const problem = configProblem(s);

  return (
    <form
      className="plate flex flex-col gap-4 p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void runOptimization();
      }}
      aria-describedby={problem ? 'config-problem' : undefined}
    >
      <Section
        title="Assets"
        help="The stocks and ETFs to split money across. Choose at least two. Search finds any Yahoo Finance listing; Indian stocks end in .NS (NSE) or .BO (BSE)."
      >
        <AssetSelector />
      </Section>

      <Section
        title="History window"
        help="The past prices the engine studies. Longer windows give more evidence but may describe an older market. At least one year; the ML strategy needs three."
      >
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-small text-ink-2">
            From
            <input type="date" value={s.startDate} max={s.endDate} onChange={(e) => s.setStartDate(e.target.value)} className="field h-9 font-mono" />
          </label>
          <label className="flex flex-col gap-1 text-small text-ink-2">
            To
            <input type="date" value={s.endDate} min={s.startDate} onChange={(e) => s.setEndDate(e.target.value)} className="field h-9 font-mono" />
          </label>
        </div>
      </Section>

      <Section
        title="Strategy"
        help="How expected returns are estimated. Historical uses past averages. ML-Enhanced blends a model forecast, scored out of sample, with a shrinkage estimate. Black-Litterman is planned."
      >
        <StrategyToggle />
        {s.method === 'historical' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="estimator" className="text-small font-medium text-ink">
              Expected-return estimator, μ
            </label>
            <Select value={s.returnEstimator} onValueChange={(v) => s.setReturnEstimator(v as ReturnEstimator)}>
              <SelectTrigger id="estimator">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ESTIMATOR_LABEL) as ReturnEstimator[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {ESTIMATOR_LABEL[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-small text-ink-2">{ESTIMATOR_HELP[s.returnEstimator]}</p>
          </div>
        )}
        {s.method === 'ml' && <BlendControl />}
      </Section>

      <Section title="Objective" help="What counts as the best mix. The optimizer searches every long-only, fully invested split and returns the best one for this goal.">
        <ObjectiveSelector />
      </Section>

      <Section title="Risk-free rate" help="The return of a riskless asset, used in Sharpe and Sortino. Defaults to 5% a year; set it for your market.">
        <div className="flex items-center gap-2">
          <input
            id="rf"
            type="number"
            inputMode="decimal"
            min={0}
            max={20}
            step={0.25}
            aria-label="Risk-free rate, percent per year"
            value={Number((s.riskFreeRate * 100).toFixed(2))}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v)) s.setRiskFreeRate(Math.min(20, Math.max(0, v)) / 100);
            }}
            className="field h-9 w-24 font-mono"
          />
          <span className="text-small text-ink-2">% per year</span>
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-4 -mb-4 flex flex-col gap-2 border-t border-rule bg-plate p-4 sm:-mx-5 sm:-mb-5 sm:p-5">
        {problem && (
          <p id="config-problem" className="text-small text-bronze" aria-live="polite">
            {problem}
          </p>
        )}
        {loading ? (
          <Button type="button" variant="secondary" size="lg" onClick={cancel}>
            <Square />
            Stop
          </Button>
        ) : (
          <Button type="submit" size="lg" disabled={!!problem}>
            <Play />
            Run optimization
          </Button>
        )}
      </div>
    </form>
  );
}

function ResultHeader({ result }: { result: PortfolioResult }) {
  const activeAnalysisId = usePortfolioStore((st) => st.activeAnalysisId);
  const setActiveAnalysisId = usePortfolioStore((st) => st.setActiveAnalysisId);
  const serial = useMemo(() => serialFor(weightsSeed(result.weights)), [result.weights]);
  const name = `${STRATEGY_LABEL[result.method]}, ${OBJECTIVE_LABEL[result.objective].toLowerCase()}, ${result.details.assets.length} assets`;

  return (
    <div className="plate flex flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start gap-5">
        <Seal weights={result.weights} animate label="Seal generated from this portfolio's weights" className="size-24 shrink-0 sm:size-28" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Serial value={serial} />
          <h2 className="font-display text-title text-ink">{name}</h2>
          <p className="text-small text-ink-2">
            {readableDate(result.details.period.start)} to {readableDate(result.details.period.end)},{' '}
            <span className="font-mono">{result.details.trading_days}</span> trading days.{' '}
            {result.method === 'historical' && <>Estimator: {ESTIMATOR_LABEL[result.returnEstimator]}. </>}
            {result.mlDetails && <>Model weight b = <span className="font-mono">{pct(result.mlDetails.blend_weight, 0)}</span>. </>}
            Risk-free rate <span className="font-mono">{pct(result.details.risk_free_rate, 2)}</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SaveAnalysisDialog
            kind="optimization"
            defaultName={name}
            request={result.request}
            result={result.data}
            saved={!!activeAnalysisId}
            onSaved={(l) => setActiveAnalysisId(l.id)}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                <Download />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => exportAllocationCsv(name, result.data)}>Allocation (CSV)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => exportJson(name, 'optimization', result.request, result.data)}>
                Configuration and result (JSON)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="secondary" size="sm" asChild>
            <Link to={activeAnalysisId ? `/app/reports/${activeAnalysisId}` : '/app/reports'}>
              <FileText />
              Report
            </Link>
          </Button>
        </div>
      </div>
      <MetricsSummary metrics={result.metrics} />
    </div>
  );
}

function LoadingResult({ ml }: { ml: boolean }) {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <div className="plate flex flex-col gap-5 p-6">
        <div className="flex items-center gap-5">
          <Seal weights={{ A: 0.3, B: 0.2, C: 0.25, D: 0.25 }} detail="mini" animate className="size-20 opacity-60" />
          <div role="status" className="flex flex-col gap-1">
            <p className="flex items-center gap-2 text-body font-medium text-ink">
              <Loader2 className="size-4 animate-spin text-intaglio" />
              {ml ? 'Training the forecasting models' : 'Fetching prices and solving'}
            </p>
            <p className="text-small text-ink-2">
              {ml
                ? 'Walk-forward validation trains Ridge and Random Forest five times. The first run takes 10 to 30 seconds; repeats are cached.'
                : 'Downloading daily prices (cached after the first request), estimating μ and Σ, then solving 500 frontier points.'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 xl:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <div className="skeleton h-3 w-20" />
              <div className="skeleton h-6 w-16" />
            </div>
          ))}
        </div>
      </div>
      <div className="skeleton h-80 w-full" />
    </div>
  );
}

/** Portfolio optimizer: configure on the left, inspect results on the right. */
export default function Optimize() {
  const { activeResult, loadingState, errorMessage, method } = usePortfolioStore();
  const { runOptimization } = useOptimize();
  const resultsRef = useRef<HTMLDivElement>(null);
  const previous = useRef(loadingState);

  useEffect(() => {
    const finished = previous.current === 'loading' && loadingState !== 'loading';
    previous.current = loadingState;
    if (finished && window.matchMedia('(max-width: 1023px)').matches) {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loadingState]);

  return (
    <>
      <PageHeader
        title="Portfolio optimizer"
        lede="Choose assets, a history window, a way of estimating returns and a goal. The result shows the weights, the risk, the frontier and every step of the maths."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[20.5rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:rounded-lg">
          <ConfigForm />
        </div>

        <div ref={resultsRef} className="flex min-w-0 scroll-mt-20 flex-col gap-5">
          {loadingState === 'error' && errorMessage && (
            <Notice
              tone="error"
              title="The optimization did not run"
              action={
                <Button variant="secondary" size="sm" onClick={() => void runOptimization()}>
                  Try again
                </Button>
              }
            >
              {errorMessage}
            </Notice>
          )}

          {loadingState === 'loading' && <LoadingResult ml={method === 'ml'} />}

          {loadingState !== 'loading' && !activeResult && loadingState !== 'error' && (
            <EmptyState title="No portfolio yet">
              Pick at least two assets and press <span className="font-medium text-ink">Run optimization</span>.
              The default basket of five large US stocks over 2021 to 2025 is a good first run.
            </EmptyState>
          )}

          {loadingState !== 'loading' && activeResult && (
            <>
              <ResultHeader result={activeResult} />
              <Tabs defaultValue="allocation">
                <TabsList aria-label="Result sections">
                  <TabsTrigger value="allocation">Allocation</TabsTrigger>
                  <TabsTrigger value="frontier">Efficient frontier</TabsTrigger>
                  <TabsTrigger value="strategy">Strategy details</TabsTrigger>
                  <TabsTrigger value="maths">The maths</TabsTrigger>
                  <TabsTrigger value="assumptions">Assumptions</TabsTrigger>
                </TabsList>
                <TabsContent value="allocation">
                  <AllocationPanel result={activeResult} />
                  <p className="mt-4 text-small text-ink-2">
                    Correlation, risk shares, drawdown and VaR are on{' '}
                    <Link to="/app/risk" className="text-intaglio underline">Risk Analytics</Link>.
                  </p>
                </TabsContent>
                <TabsContent value="frontier">
                  <FrontierPanel result={activeResult} />
                </TabsContent>
                <TabsContent value="strategy" className="flex flex-col gap-6">
                  {activeResult.mlDetails ? (
                    <div className="plate p-4 sm:p-6">
                      <MLPanel />
                    </div>
                  ) : (
                    <div className="plate p-4 sm:p-6">
                      <h3 className="text-subheading text-ink">Historical estimate</h3>
                      <p className="mt-2 max-w-3xl text-body text-ink-2">
                        Expected returns came from the {ESTIMATOR_LABEL[activeResult.returnEstimator].toLowerCase()} estimator
                        {activeResult.shrinkageIntensity !== null && (
                          <> with a data-driven shrinkage intensity of <span className="font-mono text-ink">{pct(activeResult.shrinkageIntensity, 1)}</span></>
                        )}
                        ; covariance from Ledoit-Wolf shrinkage. The optimizer then solved the{' '}
                        {OBJECTIVE_LABEL[activeResult.objective].toLowerCase()} problem with the Clarabel convex solver.
                        The Strategy Lab compares the estimators.
                      </p>
                    </div>
                  )}
                  <div className="plate p-4 sm:p-6">
                    <h3 className="mb-3 text-subheading text-ink">Methods run in this session</h3>
                    <MethodComparison />
                  </div>
                </TabsContent>
                <TabsContent value="maths">
                  <div className="plate p-4 sm:p-6">
                    <ExplainPanel />
                  </div>
                </TabsContent>
                <TabsContent value="assumptions">
                  <AssumptionsPanel result={activeResult} />
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>
    </>
  );
}

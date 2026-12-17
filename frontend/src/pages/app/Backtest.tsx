import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Loader2, Play, Square } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import Notice from '@/components/common/Notice';
import EmptyState from '@/components/common/EmptyState';
import InfoTip from '@/components/common/InfoTip';
import ChartFrame from '@/components/charts/ChartFrame';
import TimeSeriesChart, { type SeriesSpec } from '@/components/charts/TimeSeriesChart';
import SaveAnalysisDialog from '@/components/results/SaveAnalysisDialog';
import FindingsList from '@/components/results/FindingsList';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { backtestProblem, useBacktest } from '@/hooks/useBacktest';
import { useBacktestStore } from '@/store/useBacktestStore';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { backtestFindings } from '@/lib/findings';
import { exportBacktestCsv, exportJson } from '@/lib/exporters';
import { OBJECTIVE_LABEL, pct, ratio, readableDate, signedPct, STRATEGY_LABEL } from '@/utils/format';
import { cn } from '@/lib/utils';
import type { BacktestResponseData, BacktestStrategyResult } from '@/types';

const COLOR: Record<string, number> = { sample: 1, ewma: 2, shrinkage: 7, equal_weight: 3, ml_blend: 6, ml_raw: 4 };

function Settings() {
  const b = useBacktestStore();
  const p = usePortfolioStore();
  const { run, cancel } = useBacktest();
  const problem = backtestProblem(p.selectedAssets, p.startDate, p.endDate, b.trainDays, b.testDays);
  const loading = b.status === 'loading';

  return (
    <form
      className="plate grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        void run();
      }}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-small font-medium text-ink">Assets and dates</p>
        <p className="truncate font-serial text-small text-ink">{p.selectedAssets.join(' ') || 'None chosen'}</p>
        <p className="text-small text-ink-2">
          {readableDate(p.startDate)} to {readableDate(p.endDate)}.{' '}
          <Link to="/app/optimize" className="text-intaglio underline">Change in Optimize</Link>
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="bt-objective" className="text-small font-medium text-ink">Objective</label>
        <Select value={b.objective} onValueChange={(v) => b.set({ objective: v as 'max_sharpe' | 'min_variance' })}>
          <SelectTrigger id="bt-objective"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="max_sharpe">Maximum Sharpe</SelectItem>
            <SelectItem value="min_variance">Minimum variance</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-1.5">
          <label htmlFor="bt-train" className="text-small font-medium text-ink">Train / hold (days)</label>
          <InfoTip label="About the windows">
            Each portfolio is fitted on the training window only, then held unchanged for the holding
            window, which it has never seen. The windows then roll forward by one holding period.
            504 and 63 trading days are about two years and one quarter.
          </InfoTip>
        </span>
        <div className="flex gap-2">
          <input id="bt-train" type="number" min={126} max={2016} step={21} value={b.trainDays} onChange={(e) => b.set({ trainDays: Number(e.target.value) || 504 })} className="field h-9 font-mono" aria-label="Training days" />
          <input type="number" min={5} max={252} step={1} value={b.testDays} onChange={(e) => b.set({ testDays: Number(e.target.value) || 63 })} className="field h-9 font-mono" aria-label="Holding days" />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="bt-ml" className="text-small font-medium text-ink">Include ML strategies</label>
        <div className="flex h-9 items-center gap-2">
          <Switch id="bt-ml" checked={b.includeMl} onCheckedChange={(v) => b.set({ includeMl: v, trainDays: v && b.trainDays < 1008 ? 1008 : b.trainDays })} />
          <span className="text-small text-ink-2">{b.includeMl ? 'Retrains every window, several minutes' : 'Off'}</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        {loading ? (
          <Button type="button" variant="secondary" onClick={cancel}><Square />Stop</Button>
        ) : (
          <Button type="submit" disabled={!!problem}><Play />Run backtest</Button>
        )}
      </div>
      {problem && <p className="text-small text-bronze lg:col-span-5" aria-live="polite">{problem}</p>}
    </form>
  );
}

function SummaryTable({ data }: { data: BacktestResponseData }) {
  const done = data.strategies.filter((s): s is Required<BacktestStrategyResult> => !!s.summary);
  const bestSharpe = Math.max(...done.map((s) => s.summary.sharpe));
  return (
    <div className="plate overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-body">
          <caption className="px-5 pt-4 text-left">
            <span className="block text-subheading text-ink">Out-of-sample results by strategy</span>
            <span className="block text-small text-ink-2">Same windows, same assets, no transaction costs. Annualised from stitched daily returns.</span>
          </caption>
          <thead>
            <tr className="border-b border-rule text-left text-small text-ink-2">
              <th scope="col" className="px-5 py-2 font-medium">Strategy</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Return / yr</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Volatility</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Sharpe</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Max drawdown</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Total return</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Avg turnover</th>
              <th scope="col" className="px-5 py-2 text-right font-medium">Windows</th>
            </tr>
          </thead>
          <tbody>
            {data.strategies.map((s) => {
              if (!s.summary) {
                return (
                  <tr key={s.strategy} className="border-b border-rule/70">
                    <th scope="row" className="px-5 py-2.5 text-left font-normal text-ink">{STRATEGY_LABEL[s.strategy]}</th>
                    <td colSpan={7} className="px-3 py-2.5 text-ink-2">{s.error}</td>
                  </tr>
                );
              }
              const m = s.summary;
              const best = m.sharpe === bestSharpe;
              return (
                <tr key={s.strategy} className={cn('border-b border-rule/70 last:border-0', best && 'bg-tint/60')}>
                  <th scope="row" className="px-5 py-2.5 text-left font-normal text-ink">
                    <span className="inline-flex items-center gap-2">
                      <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: `rgb(var(--series-${COLOR[s.strategy]}))` }} />
                      {STRATEGY_LABEL[s.strategy]}
                      {best && <span className="text-small text-bronze">Best Sharpe</span>}
                    </span>
                  </th>
                  <td className={cn('px-3 py-2.5 text-right font-mono', m.annual_return >= 0 ? 'text-ink' : 'text-loss')}>{signedPct(m.annual_return, 1)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-ink">{pct(m.annual_volatility, 1)}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-ink">{ratio(m.sharpe)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-loss">{pct(m.max_drawdown, 1)}</td>
                  <td className={cn('px-3 py-2.5 text-right font-mono', m.total_return >= 0 ? 'text-ink' : 'text-loss')}>{signedPct(m.total_return, 1)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-ink">{m.avg_turnover === null ? 'n/a' : pct(m.avg_turnover, 0)}</td>
                  <td className="px-5 py-2.5 text-right font-mono text-ink-2">
                    {m.n_windows}
                    {m.failed_windows > 0 && <span className="text-bronze"> ({m.failed_windows} failed)</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PeriodTable({ data }: { data: BacktestResponseData }) {
  const done = data.strategies.filter((s) => s.periods?.length);
  const ref = done[0]?.periods ?? [];
  const max = Math.max(...done.flatMap((s) => s.periods!.map((p) => Math.abs(p.return))), 0.0001);
  return (
    <ChartFrame
      title="Return in each holding period"
      sample="out_of_sample"
      description="Table of every holding period's return for each strategy."
      caption="Each column is one unseen holding window. Shading strength follows the size of the move; the number is always printed."
    >
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-[2px] text-micro">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 bg-plate pr-2 text-left font-normal text-ink-2">Strategy</th>
              {ref.map((p) => (
                <th key={p.start} scope="col" className="whitespace-nowrap px-1 font-normal text-ink-2">{p.start.slice(0, 7)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {done.map((s) => (
              <tr key={s.strategy}>
                <th scope="row" className="sticky left-0 whitespace-nowrap bg-plate pr-2 text-left font-normal text-ink">{STRATEGY_LABEL[s.strategy]}</th>
                {s.periods!.map((p) => (
                  <td
                    key={p.start}
                    title={`${STRATEGY_LABEL[s.strategy]}, ${p.start} to ${p.end}: ${signedPct(p.return, 2)}`}
                    className={cn('h-8 min-w-[3.25rem] rounded-sm px-1 text-center font-mono', Math.abs(p.return) / max > 0.6 ? 'text-paper' : 'text-ink')}
                    style={{ backgroundColor: `rgb(var(${p.return >= 0 ? '--gain' : '--loss'}) / ${(Math.abs(p.return) / max) * 0.85})` }}
                  >
                    {signedPct(p.return, 1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartFrame>
  );
}

function Results({ data }: { data: BacktestResponseData }) {
  const b = useBacktestStore();
  const done = data.strategies.filter((s) => s.series);
  const dates = done[0]?.series?.dates ?? [];
  const specs: SeriesSpec[] = done.map((s) => ({ key: s.strategy, label: STRATEGY_LABEL[s.strategy], color: COLOR[s.strategy], dashed: s.strategy === 'equal_weight' }));
  const pick = (k: 'wealth' | 'drawdown' | 'rolling_vol' | 'rolling_sharpe') => Object.fromEntries(done.map((s) => [s.strategy, s.series![k]]));
  const findings = useMemo(() => backtestFindings(data), [data]);
  const name = `Backtest, ${OBJECTIVE_LABEL[data.objective].toLowerCase()}, ${data.assets.length} assets`;

  return (
    <div className="flex flex-col gap-5">
      <div className="plate flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div>
          <h2 className="font-display text-title text-ink">{name}</h2>
          <p className="text-small text-ink-2">
            <span className="font-mono">{data.n_windows}</span> windows, train <span className="font-mono">{data.train_days}</span> days,
            hold <span className="font-mono">{data.test_days}</span> days. Unseen period {readableDate(data.first_test_date)} to {readableDate(data.last_test_date)}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SaveAnalysisDialog kind="backtest" defaultName={name} request={b.request} result={data} saved={!!b.analysisId} onSaved={(l) => b.set({ analysisId: l.id })} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm"><Download />Export</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => exportBacktestCsv(name, data)}>Results and periods (CSV)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => exportJson(name, 'backtest', b.request, data)}>Configuration and result (JSON)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {b.analysisId && (
            <Button variant="secondary" size="sm" asChild>
              <Link to={`/app/reports/${b.analysisId}`}><FileText />Report</Link>
            </Button>
          )}
        </div>
      </div>

      <FindingsList findings={findings} />
      <SummaryTable data={data} />

      <ChartFrame
        title="Growth of 1, out of sample"
        sample="out_of_sample"
        description="Cumulative growth of each strategy over the stitched unseen holding periods."
        caption="Every strategy uses the same windows and starts at 1. Lines diverge only through the weights each method chose."
      >
        <TimeSeriesChart dates={dates} values={pick('wealth')} series={specs} format={(v) => `${v.toFixed(2)}x`} reference={1} height={320} />
      </ChartFrame>

      <div className="grid gap-5 xl:grid-cols-2">
        <ChartFrame title="Drawdown from the previous high" sample="out_of_sample" description="Drawdown of each strategy over the unseen periods.">
          <TimeSeriesChart dates={dates} values={pick('drawdown')} series={specs} format={(v) => pct(v, 0)} domain={['auto', 0]} />
        </ChartFrame>
        <ChartFrame title="Rolling 63-day Sharpe ratio" sample="out_of_sample" description="Rolling Sharpe ratio of each strategy." caption="Noisy by nature: a quarter of daily data gives a wide band of uncertainty.">
          <TimeSeriesChart dates={dates} values={pick('rolling_sharpe')} series={specs} format={(v) => v.toFixed(1)} reference={0} />
        </ChartFrame>
      </div>
      <ChartFrame title="Rolling 63-day volatility, yearly" sample="out_of_sample" description="Rolling annualised volatility of each strategy.">
        <TimeSeriesChart dates={dates} values={pick('rolling_vol')} series={specs} format={(v) => pct(v, 0)} height={240} />
      </ChartFrame>
      <PeriodTable data={data} />
    </div>
  );
}

/** Walk-forward backtest: every strategy fitted on the past and judged on unseen data. */
export default function Backtest() {
  const { status, result, error, includeMl } = useBacktestStore();
  const { run } = useBacktest();
  return (
    <>
      <PageHeader
        title="Backtesting"
        lede="The honest test. Each strategy is fitted on a training window, then held through days it never saw. Results here are out of sample."
      />
      <div className="flex flex-col gap-5">
        <Settings />
        {status === 'error' && error && (
          <Notice tone="error" title="The backtest did not run" action={<Button variant="secondary" size="sm" onClick={() => void run()}>Try again</Button>}>
            {error}
          </Notice>
        )}
        {status === 'loading' && (
          <div className="plate flex items-start gap-3 p-5" role="status">
            <Loader2 className="mt-0.5 size-4 animate-spin text-intaglio" />
            <div>
              <p className="text-body font-medium text-ink">Rolling through the windows</p>
              <p className="text-small text-ink-2">
                {includeMl
                  ? 'Training the forecasting models in every window. Expect several minutes for a long history.'
                  : 'Fitting three estimators and the equal-weight baseline in every window. Usually a few seconds.'}
              </p>
            </div>
          </div>
        )}
        {status !== 'loading' && result && <Results data={result} />}
        {status === 'idle' && !result && (
          <EmptyState title="No backtest yet">
            It uses the assets and dates from Optimize. Two years of training and one quarter of holding
            need at least about two and a half years of history.
          </EmptyState>
        )}
      </div>
    </>
  );
}

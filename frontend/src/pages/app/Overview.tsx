import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChartSpline, FlaskConical, History, ShieldAlert } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import Notice from '@/components/common/Notice';
import Seal from '@/components/brand/Seal';
import Serial from '@/components/brand/Serial';
import AllocationBars from '@/components/charts/AllocationBars';
import MetricsSummary from '@/components/results/MetricsSummary';
import MethodComparison from '@/components/results/MethodComparison';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/auth/AuthContext';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { useBacktestStore } from '@/store/useBacktestStore';
import { apiService } from '@/services/apiService';
import { activateSavedOptimization } from '@/hooks/useAnalyses';
import { serialFor, weightsSeed } from '@/lib/guilloche';
import { concentration, OBJECTIVE_LABEL, pct, ratio, readableDate, relativeDay, STRATEGY_LABEL } from '@/utils/format';
import type { AnalysisListing, HistoryItem } from '@/types';

function Onboarding() {
  const steps = [
    ['Build a portfolio', 'Pick assets and a goal in Optimize. The result comes with its weights, risk, frontier and worked maths.', '/app/optimize', 'Open the optimizer'],
    ['Test it out of sample', 'Backtesting refits every method on past windows and judges it on days it never saw.', '/app/backtest', 'Open backtesting'],
    ['Save and report', 'Saved analyses get a seal engraved from their weights and a printable research report.', '/app/saved', 'See saved analyses'],
  ] as const;
  return (
    <section className="plate grid gap-0 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="flex flex-col justify-between gap-6 border-b border-rule bg-sunk/60 p-6 lg:border-b-0 lg:border-r sm:p-8">
        <div>
          <h2 className="font-display text-display-sm font-medium leading-tight text-ink">Start with a first portfolio</h2>
          <p className="mt-3 max-w-md text-base text-ink-2">
            Nothing has been run in this workspace yet. A first optimization takes a few seconds with the default basket.
          </p>
        </div>
        <Seal weights={{ AAPL: 0.2, MSFT: 0.2, NVDA: 0.2, JPM: 0.2, KO: 0.2 }} className="mx-auto aspect-square w-full max-w-[15rem] opacity-80" />
      </div>
      <ol className="flex flex-col divide-y divide-rule">
        {steps.map(([title, body, to, cta], i) => (
          <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 p-6 sm:p-8">
            <span className="font-display text-title text-bronze">{i + 1}</span>
            <div className="flex flex-col items-start gap-2">
              <h3 className="text-subheading text-ink">{title}</h3>
              <p className="text-body text-ink-2">{body}</p>
              <Button variant={i === 0 ? 'primary' : 'quiet'} size="sm" asChild className={i === 0 ? 'mt-1' : 'px-0'}>
                <Link to={to}>{cta}</Link>
              </Button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ActivePortfolio() {
  const r = usePortfolioStore((s) => s.activeResult)!;
  const c = concentration(r.weights);
  return (
    <section className="plate flex flex-col gap-6 p-5 sm:p-6" aria-labelledby="active-heading">
      <div className="flex flex-wrap items-center gap-5">
        <Seal weights={r.weights} label="Active portfolio seal" className="size-20" />
        <div className="min-w-0 flex-1">
          <Serial value={serialFor(weightsSeed(r.weights))} />
          <h2 id="active-heading" className="font-display text-title text-ink">
            {STRATEGY_LABEL[r.method]}, {OBJECTIVE_LABEL[r.objective].toLowerCase()}
          </h2>
          <p className="text-small text-ink-2">
            {r.details.assets.length} assets, {readableDate(r.details.period.start)} to {readableDate(r.details.period.end)}. In-sample figures.
          </p>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <Link to="/app/optimize">Open in optimizer<ArrowRight /></Link>
        </Button>
      </div>
      <MetricsSummary metrics={r.metrics} />
      <div className="grid gap-6 border-t border-rule pt-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <h3 className="mb-3 text-body font-semibold text-ink">Allocation</h3>
          <AllocationBars weights={r.weights} hideZero />
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-body font-semibold text-ink">Risk exposure</h3>
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-small text-ink-2">Effective holdings</dt>
              <dd className="font-mono text-value text-ink">{c.effective.toFixed(1)}</dd>
            </div>
            <div>
              <dt className="text-small text-ink-2">Largest weight</dt>
              <dd className="font-mono text-value text-ink">{pct(c.largest, 1)}</dd>
            </div>
            {r.data.analytics && (
              <div className="col-span-2">
                <dt className="text-small text-ink-2">Largest risk share</dt>
                <dd className="text-body text-ink">
                  {(() => {
                    const top = [...r.data.analytics.risk_contributions].sort((a, b) => b.share - a.share)[0];
                    return (
                      <>
                        <span className="font-serial">{top.ticker}</span> carries <span className="font-mono">{pct(top.share, 0)}</span> of the risk
                        with <span className="font-mono">{pct(top.weight, 0)}</span> of the money
                      </>
                    );
                  })()}
                </dd>
              </div>
            )}
          </dl>
          <Button variant="quiet" size="sm" asChild className="self-start px-0">
            <Link to="/app/risk">Full risk analytics<ArrowRight /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function LatestSaved({ item }: { item: AnalysisListing }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const m = item.summary.metrics;
  const reopen = async () => {
    if (item.kind === 'backtest') return navigate(`/app/reports/${item.id}`);
    setBusy(true);
    try {
      activateSavedOptimization(await apiService.getAnalysis(item.id));
      navigate('/app/optimize');
    } finally {
      setBusy(false);
    }
  };
  const figures: [string, number | null | undefined, (v: number) => string][] = m
    ? [
        ['Expected return', m.expected_return, (v) => pct(v, 1)],
        ['Volatility', m.volatility, (v) => pct(v, 1)],
        ['Sharpe ratio', m.sharpe_ratio, (v) => ratio(v)],
        ['Max drawdown', m.max_drawdown, (v) => pct(v, 1)],
      ]
    : [];
  return (
    <section className="plate flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="latest-heading">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
        {item.summary.weights && <Seal weights={item.summary.weights} label="Seal of the latest saved analysis" className="size-16 shrink-0 sm:size-20" />}
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <Serial value={serialFor(item.summary.weights ? weightsSeed(item.summary.weights) : item.id)} />
          <h2 id="latest-heading" className="font-display text-title text-ink">{item.name}</h2>
          <p className="text-small text-ink-2">
            Latest saved analysis, {relativeDay(item.created_at).toLowerCase()}. No portfolio is open in this session; reopen it to inspect or extend it.
          </p>
        </div>
        <Button size="sm" onClick={() => void reopen()} disabled={busy}>
          {item.kind === 'backtest' ? 'Open report' : 'Reopen in optimizer'}
          <ArrowRight />
        </Button>
      </div>
      {figures.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-rule pt-5">
        <p className="text-small text-ink-2">In sample: measured on the same history the weights were fitted to.</p>
        <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {figures.map(([label, v, f]) => (
            <div key={label}>
              <dt className="text-small text-ink-2">{label}</dt>
              <dd className="font-mono text-value text-ink">{typeof v === 'number' ? f(v) : 'n/a'}</dd>
            </div>
          ))}
        </dl>
        </div>
      )}
    </section>
  );
}

function RecentSaved({ items, error }: { items: AnalysisListing[] | null; error: string | null }) {
  return (
    <section className="plate flex flex-col p-5" aria-labelledby="recent-heading">
      <div className="flex items-baseline justify-between">
        <h2 id="recent-heading" className="text-subheading text-ink">Recently saved</h2>
        <Link to="/app/saved" className="text-small text-intaglio underline">All saved</Link>
      </div>
      {error && <p className="mt-3 text-small text-loss">{error}</p>}
      {!items && !error && <div className="skeleton mt-4 h-24" />}
      {items && !items.length && <p className="mt-3 text-body text-ink-2">Nothing saved yet. Saved analyses appear here.</p>}
      {items && items.length > 0 && (
        <ul className="mt-3 divide-y divide-rule">
          {items.slice(0, 5).map((a) => (
            <li key={a.id}>
              <Link to={`/app/reports/${a.id}`} className="flex items-center gap-3 py-2.5 hover:bg-tint/50">
                {a.summary.weights ? <Seal weights={a.summary.weights} detail="mini" className="size-8 shrink-0" /> : <History className="size-4 shrink-0 text-engraving" />}
                <span className="min-w-0 flex-1 truncate text-body text-ink">{a.name}</span>
                <span className="shrink-0 text-small text-ink-2">{relativeDay(a.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentRuns({ items }: { items: HistoryItem[] | null }) {
  return (
    <section className="plate flex flex-col p-5" aria-labelledby="runs-heading">
      <h2 id="runs-heading" className="text-subheading text-ink">Latest runs</h2>
      {!items && <div className="skeleton mt-4 h-24" />}
      {items && !items.length && <p className="mt-3 text-body text-ink-2">Runs you make while signed in are logged automatically.</p>}
      {items && items.length > 0 && (
        <ul className="mt-3 divide-y divide-rule">
          {items.map((h) => (
            <li key={h.id} className="flex items-center gap-3 py-2.5 text-body">
              <span className="min-w-0 flex-1 truncate text-ink">
                {h.kind === 'optimization' ? STRATEGY_LABEL[h.summary.method ?? ''] : 'Backtest'}{' '}
                <span className="font-serial text-small text-ink-2">{h.summary.assets.slice(0, 4).join(' ')}</span>
                {h.summary.assets.length > 4 && <span className="text-small text-ink-2"> and {h.summary.assets.length - 4} more</span>}
              </span>
              {h.summary.metrics?.sharpe_ratio != null && <span className="font-mono text-small text-ink">Sharpe {ratio(h.summary.metrics.sharpe_ratio)}</span>}
              <span className="w-20 shrink-0 text-right text-small text-ink-2">{relativeDay(h.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const SHORTCUTS = [
  { to: '/app/optimize', label: 'Optimize', icon: ChartSpline, text: 'New portfolio' },
  { to: '/app/backtest', label: 'Backtesting', icon: History, text: 'Out-of-sample test' },
  { to: '/app/strategy-lab', label: 'Strategy Lab', icon: FlaskConical, text: 'How the methods differ' },
  { to: '/app/risk', label: 'Risk Analytics', icon: ShieldAlert, text: 'Correlation and VaR' },
];

/** Workspace overview: the active portfolio, research status and shortcuts. */
export default function Overview() {
  const { user } = useAuth();
  const active = usePortfolioStore((s) => s.activeResult);
  const results = usePortfolioStore((s) => s.results);
  const backtest = useBacktestStore((s) => s.result);
  const first = user?.name.split(' ')[0];
  const [saved, setSaved] = useState<AnalysisListing[] | null>(null);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [runs, setRuns] = useState<HistoryItem[] | null>(null);
  useEffect(() => {
    apiService
      .listAnalyses()
      .then(setSaved)
      .catch((e: unknown) => {
        setSaved([]);
        setSavedError(e instanceof Error ? e.message : 'Could not load.');
      });
    apiService
      .history(5)
      .then((h) => setRuns(h.items))
      .catch(() => setRuns([]));
  }, []);
  const nothingYet = saved !== null && runs !== null && saved.length === 0 && runs.length === 0;
  return (
    <>
      <PageHeader
        title={first ? `Good to see you, ${first}` : 'Overview'}
        lede={active ? 'Your active portfolio and the state of your research.' : 'Your research workspace.'}
      />
      <div className="flex flex-col gap-5">
        {active ? (
          <ActivePortfolio />
        ) : saved && saved.length > 0 ? (
          <LatestSaved item={saved[0]} />
        ) : nothingYet ? (
          <Onboarding />
        ) : saved === null || runs === null ? (
          <div className="skeleton h-48 w-full" aria-busy="true" />
        ) : (
          <Notice tone="info" title="No portfolio is open" action={<Button size="sm" asChild><Link to="/app/optimize">Open the optimizer</Link></Button>}>
            You have run experiments but saved none yet. Load a run's settings from Saved, under Run history.
          </Notice>
        )}
        {Object.keys(results).length > 1 && (
          <section className="plate p-5 sm:p-6">
            <h2 className="mb-3 text-subheading text-ink">Strategy comparison, this session</h2>
            <MethodComparison />
          </section>
        )}
        {backtest && (
          <Notice tone="info" title="Latest backtest in this session" action={<Button variant="secondary" size="sm" asChild><Link to="/app/backtest">Open results</Link></Button>}>
            {backtest.n_windows} out-of-sample windows over {backtest.assets.length} assets.
          </Notice>
        )}
        <div className="grid gap-5 lg:grid-cols-2">
          <RecentSaved items={saved} error={savedError} />
          <RecentRuns items={runs} />
        </div>
        <nav aria-label="Shortcuts" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SHORTCUTS.map(({ to, label, icon: Icon, text }) => (
            <Link key={to} to={to} className="group flex items-center gap-3 rounded-lg border border-rule px-4 py-3 transition-colors hover:border-intaglio hover:bg-plate">
              <Icon className="size-4 text-engraving" strokeWidth={1.6} />
              <span className="flex-1">
                <span className="block text-body font-medium text-ink">{label}</span>
                <span className="block text-small text-ink-2">{text}</span>
              </span>
              <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}

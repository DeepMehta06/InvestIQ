import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleAlert, CircleCheck, Scale } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '@/components/common/PageHeader';
import Notice from '@/components/common/Notice';
import Tex from '@/components/common/Tex';
import ChartFrame from '@/components/charts/ChartFrame';
import { axisTick, useChartTheme } from '@/components/charts/useChartTheme';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { useBacktestStore } from '@/store/useBacktestStore';
import { featureLabel, skillVerdict } from '@/utils/ml';
import { pct, ratio, signedPct, STRATEGY_LABEL } from '@/utils/format';
import { cn } from '@/lib/utils';
import type { MLDetails } from '@/types';

interface StrategySpec {
  id: string;
  name: string;
  status: 'available' | 'baseline' | 'planned';
  idea: string;
  mu: string;
  muTex: string;
  sigma: string;
  objective: string;
  parameters: [string, string][];
  assumptions: string[];
  limitations: string[];
}

const COV = 'Ledoit-Wolf shrinkage of the sample covariance, annualised by 252.';
const OBJ = 'Maximum Sharpe, minimum variance or a target return; long-only and fully invested, solved with cvxpy (Clarabel).';

const STRATEGIES: StrategySpec[] = [
  {
    id: 'sample',
    name: 'Historical, sample mean',
    status: 'available',
    idea: 'The past average daily return is the best guess for the future.',
    mu: 'Arithmetic mean of daily simple returns, annualised.',
    muTex: '\\hat\\mu_i = 252 \\cdot \\frac{1}{T}\\sum_{t=1}^{T} r_{i,t}',
    sigma: COV,
    objective: OBJ,
    parameters: [['Trading days per year', '252'], ['Minimum history', '252 days']],
    assumptions: ['Returns are stationary: the future distribution matches the sample.', 'Every day in the window is equally informative.'],
    limitations: ['Mean estimates are very noisy; with a few years of data the error can exceed the mean itself.', 'Markowitz amplifies that error into concentrated weights.'],
  },
  {
    id: 'ewma',
    name: 'Historical, EWMA',
    status: 'available',
    idea: 'Recent behaviour matters more, so older days are down-weighted exponentially.',
    mu: 'Exponentially weighted mean with a 63-day half-life, annualised.',
    muTex: '\\hat\\mu_i = 252 \\sum_{t} \\omega_t\\, r_{i,t},\\quad \\omega_t \\propto 2^{-(T-t)/h},\\; h = 63',
    sigma: COV,
    objective: OBJ,
    parameters: [['Half-life', '63 trading days'], ['Weights', 'Normalised to sum to 1']],
    assumptions: ['Recent momentum persists over the holding period.'],
    limitations: ['Uses even fewer effective observations than the sample mean, so it is noisier.', 'Can chase short-lived trends.'],
  },
  {
    id: 'shrinkage',
    name: 'Historical, shrinkage',
    status: 'available',
    idea: 'Extreme averages are probably partly luck, so pull each one toward a common grand mean.',
    mu: 'Sample means shrunk toward the minimum-variance grand mean by a data-driven intensity s.',
    muTex: '\\hat\\mu_i = 252 \\big[(1-s)\\,\\bar r_i + s\\,\\bar r_{\\text{grand}}\\big],\\quad 0 \\le s \\le 1',
    sigma: COV,
    objective: OBJ,
    parameters: [['Intensity s', 'Estimated from the data each run and reported'], ['Target', 'Minimum-variance grand mean']],
    assumptions: ['Assets have more in common than their noisy averages suggest.'],
    limitations: ['Shrinks real differences as well as noise.', 'Still a historical estimate.'],
  },
  {
    id: 'equal_weight',
    name: 'Equal weight',
    status: 'baseline',
    idea: 'Ignore estimates entirely and split money evenly. A hard baseline to beat.',
    mu: 'Not used.',
    muTex: 'w_i = \\tfrac{1}{N}',
    sigma: 'Not used.',
    objective: 'None: the weights are fixed.',
    parameters: [['Weights', '1/N each']],
    assumptions: ['No asset is predictably better than another.'],
    limitations: ['Ignores risk differences and correlation.', 'Available as a baseline in Backtesting, not as an optimizer option.'],
  },
  {
    id: 'ml',
    name: 'ML-Enhanced',
    status: 'available',
    idea: 'Learn from price patterns to forecast next month, then blend that forecast with a cautious historical estimate.',
    mu: 'Blend of the shrinkage estimate and an annualised 21-day ensemble forecast from Ridge and Random Forest.',
    muTex: '\\hat\\mu_i = (1-b)\\,\\hat\\mu_i^{\\text{shrink}} + b\\cdot\\tfrac{252}{21}\\,\\hat f_i,\\quad \\hat f_i = \\alpha\\,\\hat f_i^{\\text{ridge}} + (1-\\alpha)\\,\\hat f_i^{\\text{forest}}',
    sigma: COV,
    objective: OBJ,
    parameters: [
      ['Blend b', '0 to 1, default 0.5'],
      ['Features', 'Trailing returns (5, 21, 63, 126 days), volatility (21, 63), 20/60-day trend, distance from 1-year high'],
      ['Validation', '5 expanding walk-forward folds with a 21-day purge'],
      ['Ensemble weight α', 'Proportional to inverse out-of-sample MSE'],
      ['Random Forest', '200 trees, depth 5, 50 rows per leaf'],
    ],
    assumptions: ['Past price patterns carry some information about next month.', 'One pooled model generalises across stocks.'],
    limitations: ['Monthly return forecasting has a very low signal-to-noise ratio; the model often fails to beat a naive guess.', 'Needs at least three years of history.'],
  },
  {
    id: 'bl',
    name: 'Black-Litterman',
    status: 'planned',
    idea: 'Start from market-implied returns and tilt them toward your own views, weighted by confidence.',
    mu: 'Posterior mean combining equilibrium returns Π with views (P, Q, Ω).',
    muTex: '\\mu_{BL} = \\big[(\\tau\\Sigma)^{-1} + P^\\top\\Omega^{-1}P\\big]^{-1}\\big[(\\tau\\Sigma)^{-1}\\Pi + P^\\top\\Omega^{-1}Q\\big]',
    sigma: COV,
    objective: OBJ,
    parameters: [['Status', 'Planned for a later phase; not available in the optimizer']],
    assumptions: ['Market-cap weights reflect equilibrium.'],
    limitations: ['Not implemented yet.'],
  },
];

const STATUS = {
  available: { text: 'Available in Optimize', className: 'text-intaglio' },
  baseline: { text: 'Baseline in Backtesting', className: 'text-ink-2' },
  planned: { text: 'Planned', className: 'text-bronze' },
};

function StrategySheet({ s }: { s: StrategySpec }) {
  return (
    <article className={cn('plate flex flex-col gap-5 p-5 sm:p-7', s.status === 'planned' && 'border-dashed')}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-title text-ink">{s.name}</h2>
          <p className="mt-1 max-w-2xl text-base text-ink-2">{s.idea}</p>
        </div>
        <span className={cn('text-small font-medium', STATUS[s.status].className)}>{STATUS[s.status].text}</span>
      </header>
      <div className="overflow-x-auto rounded-md border border-rule bg-sunk px-4 py-3">
        <Tex block tex={s.muTex} />
      </div>
      <dl className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        {[
          ['Expected-return estimate', s.mu],
          ['Covariance estimate', s.sigma],
          ['Optimization objective', s.objective],
          ['Risk metrics reported', 'Volatility, Sharpe, Sortino, max drawdown, historical and parametric VaR, CVaR'],
        ].map(([k, v]) => (
          <div key={k} className="border-t border-rule pt-3">
            <dt className="text-small text-ink-2">{k}</dt>
            <dd className="mt-1 text-body text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 md:grid-cols-3">
        <div>
          <h3 className="text-body font-semibold text-ink">Parameters</h3>
          <dl className="mt-2 space-y-1.5 text-small">
            {s.parameters.map(([k, v]) => (
              <div key={k}>
                <dt className="text-ink-2">{k}</dt>
                <dd className="text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="text-body font-semibold text-ink">Assumptions</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-small text-ink-2 marker:text-engraving">
            {s.assumptions.map((a) => <li key={a}>{a}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="text-body font-semibold text-ink">Known limitations</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-small text-ink-2 marker:text-loss">
            {s.limitations.map((a) => <li key={a}>{a}</li>)}
          </ul>
        </div>
      </div>
    </article>
  );
}

const RECORDED: [string, number, number][] = [
  ['sample', 0.65, 0.55],
  ['ewma', 0.71, 0.39],
  ['shrinkage', 0.63, 0.74],
  ['equal_weight', 0.71, 0.89],
  ['ml_blend', 0.91, 0.6],
  ['ml_raw', 0.87, 0.72],
];

function Evidence() {
  const backtest = useBacktestStore((s) => s.result);
  return (
    <div className="flex flex-col gap-5">
      {backtest ? (
        <ChartFrame
          title="Your latest backtest: out-of-sample Sharpe by strategy"
          sample="out_of_sample"
          description="Out-of-sample Sharpe ratios from your latest backtest."
        >
          <ul className="flex flex-col gap-2">
            {backtest.strategies.filter((s) => s.summary).map((s) => (
              <li key={s.strategy} className="grid grid-cols-[11rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-body">
                <span className="truncate text-ink">{STRATEGY_LABEL[s.strategy]}</span>
                <span className="h-3 rounded-sm bg-sunk">
                  <span className={cn('block h-full rounded-sm', s.summary!.sharpe >= 0 ? 'bg-intaglio' : 'bg-loss')} style={{ width: `${Math.min(100, (Math.abs(s.summary!.sharpe) / 1.5) * 100)}%` }} />
                </span>
                <span className="text-right font-mono text-ink">{ratio(s.summary!.sharpe)}</span>
              </li>
            ))}
          </ul>
        </ChartFrame>
      ) : (
        <Notice tone="info" title="Run a backtest to see evidence for your own assets" action={<Button size="sm" asChild><Link to="/app/backtest">Open backtesting</Link></Button>}>
          Every method is refitted on rolling windows and judged on unseen days with identical settings.
        </Notice>
      )}
      <section className="plate p-5 sm:p-6" aria-labelledby="recorded-heading">
        <h3 id="recorded-heading" className="text-subheading text-ink">Recorded project evidence</h3>
        <p className="mt-1 text-small text-ink-2">
          Out of sample. Measured with <span className="font-serial">scripts/evaluate_estimators.py</span> on two baskets, 2010 to 2025,
          1008-day training and 63-day holding windows (about 42 per basket), maximum Sharpe, 5% risk-free rate. Source: docs/phases/PHASE_3.md.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[26rem] text-body">
            <thead>
              <tr className="border-b border-rule text-left text-small text-ink-2">
                <th scope="col" className="py-2 font-medium">Strategy</th>
                <th scope="col" className="py-2 text-right font-medium">US basket Sharpe</th>
                <th scope="col" className="py-2 text-right font-medium">India basket Sharpe</th>
              </tr>
            </thead>
            <tbody>
              {RECORDED.map(([k, us, india]) => (
                <tr key={k} className="border-b border-rule/70 last:border-0">
                  <th scope="row" className="py-2 text-left font-normal text-ink">{STRATEGY_LABEL[k]}</th>
                  <td className={cn('py-2 text-right font-mono', us === 0.91 ? 'font-semibold text-ink' : 'text-ink-2')}>{us.toFixed(2)}</td>
                  <td className={cn('py-2 text-right font-mono', india === 0.89 ? 'font-semibold text-ink' : 'text-ink-2')}>{india.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-3xl text-body text-ink">
          The result is mixed. ML blended had the best Sharpe on the US basket but finished below equal weight and shrinkage on the Indian basket,
          where equal weight was best. It does not show that ML is reliably better.
        </p>
        <p className="mt-2 max-w-3xl text-small text-ink-2">
          Limits: large caps chosen with hindsight (survivorship bias), no transaction costs, no significance test, a US-style risk-free rate applied to
          the Indian basket, no currency adjustment. Compare strategies within a basket, not across baskets.
        </p>
      </section>
    </div>
  );
}

function MLVerdict({ d }: { d: MLDetails }) {
  const r2 = d.validation.scores.ensemble.r2_vs_naive;
  const v = skillVerdict(r2);
  const Icon = v === 'better' ? CircleCheck : v === 'worse' ? CircleAlert : Scale;
  const text = {
    better: 'The ensemble beat the naive average-month baseline on unseen months.',
    same: 'The ensemble matched the naive average-month baseline: no measurable skill.',
    worse: 'The ensemble underperformed the naive average-month baseline on unseen months.',
  }[v];
  return (
    <div className={cn('flex gap-3 rounded-lg border p-4', v === 'better' ? 'border-gain/40 bg-positive-dim' : v === 'worse' ? 'border-loss/40 bg-negative-dim' : 'border-rule bg-plate')}>
      <Icon className={cn('mt-0.5 size-5 shrink-0', v === 'better' ? 'text-gain' : v === 'worse' ? 'text-loss' : 'text-ink-2')} />
      <div>
        <p className="text-body font-semibold text-ink">{text}</p>
        <p className="text-small text-ink-2">
          Skill against the baseline (R² vs naive): <span className="font-mono text-ink">{r2 === null ? 'n/a' : signedPct(r2, 2)}</span>, over{' '}
          <span className="font-mono">{d.validation.n_test_rows.toLocaleString('en-US')}</span> stock-days from {d.validation.test_start} to {d.validation.test_end}.
        </p>
      </div>
    </div>
  );
}

function MLDiagnostics({ d, weights }: { d: MLDetails; weights: Record<string, number> }) {
  const theme = useChartTheme();
  const forecasts = useMemo(
    () => d.stocks.map((s) => ({ ticker: s.ticker, ridge: s.ridge, forest: s.random_forest, ensemble: s.ensemble })),
    [d.stocks],
  );
  const annual = useMemo(
    () => d.stocks.map((s) => ({ ticker: s.ticker, history: s.historical_annual_return, model: s.ml_annual_return, blended: s.blended_annual_return })),
    [d.stocks],
  );
  const importance = useMemo(
    () =>
      Object.keys(d.importances.random_forest)
        .map((k) => ({ name: featureLabel(k), forest: d.importances.random_forest[k], ridge: d.importances.ridge[k] ?? 0 }))
        .sort((a, b) => b.forest - a.forest),
    [d.importances],
  );
  const scores = (['ridge', 'random_forest', 'ensemble', 'naive'] as const).map((k) => ({ k, ...d.validation.scores[k] }));
  const tick = axisTick(theme);
  const tip = { contentStyle: { background: theme.plate, border: `1px solid ${theme.rule}`, borderRadius: 6, fontSize: 12 }, itemStyle: { color: theme.ink } };

  return (
    <div className="flex flex-col gap-5">
      <MLVerdict d={d} />
      <div className="grid gap-5 xl:grid-cols-2">
        <ChartFrame title={`${d.horizon_days}-day return forecast per stock, by model`} sample="forecast" description="Ridge, Random Forest and ensemble forecasts for each stock.">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={forecasts} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={theme.rule} strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="ticker" tick={tick} stroke={theme.rule} />
              <YAxis tickFormatter={(v: number) => pct(v, 1)} tick={tick} stroke={theme.rule} width={52} />
              <ReferenceLine y={0} stroke={theme.ink3} />
              <Tooltip {...tip} formatter={(v: number) => signedPct(v, 2)} />
              <Legend wrapperStyle={{ fontSize: 12, color: theme.ink2 }} />
              <Bar dataKey="ridge" name="Ridge" fill={theme.series[1]} isAnimationActive={false} />
              <Bar dataKey="forest" name="Random Forest" fill={theme.series[2]} isAnimationActive={false} />
              <Bar dataKey="ensemble" name={`Ensemble (Ridge ${pct(d.model_weights.ridge, 0)})`} fill={theme.series[0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <ChartFrame title="Yearly expected return: history, model and the blend used" sample="forecast" description="Historical, model and blended annual expected returns per stock.">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={annual} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={theme.rule} strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="ticker" tick={tick} stroke={theme.rule} />
              <YAxis tickFormatter={(v: number) => pct(v, 0)} tick={tick} stroke={theme.rule} width={52} />
              <ReferenceLine y={0} stroke={theme.ink3} />
              <Tooltip {...tip} formatter={(v: number) => signedPct(v, 1)} />
              <Legend wrapperStyle={{ fontSize: 12, color: theme.ink2 }} />
              <Bar dataKey="history" name="Shrinkage estimate" fill={theme.series[6]} isAnimationActive={false} />
              <Bar dataKey="model" name="Model, annualised" fill={theme.series[2]} isAnimationActive={false} />
              <Bar dataKey="blended" name={`Blend used (b = ${pct(d.blend_weight, 0)})`} fill={theme.series[0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ChartFrame title="Feature importance" description="Random Forest importance shares and Ridge standardised coefficients per feature." caption="Forest shares sum to 100%. Ridge values are signed standardised coefficients: the direction and strength of a linear effect.">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={importance} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={theme.rule} strokeDasharray="2 4" horizontal={false} />
              <XAxis type="number" tick={tick} stroke={theme.rule} tickFormatter={(v: number) => v.toFixed(2)} />
              <YAxis type="category" dataKey="name" tick={{ ...tick, fontSize: 10 }} stroke={theme.rule} width={150} />
              <ReferenceLine x={0} stroke={theme.ink3} />
              <Tooltip {...tip} formatter={(v: number) => v.toFixed(3)} />
              <Legend wrapperStyle={{ fontSize: 12, color: theme.ink2 }} />
              <Bar dataKey="forest" name="Forest share" fill={theme.series[0]} isAnimationActive={false} />
              <Bar dataKey="ridge" name="Ridge coefficient" fill={theme.series[2]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <ChartFrame title="Report card against the naive baseline" sample="out_of_sample" description="Prediction error, skill, hit rate and rank IC for each model and the naive baseline.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-body">
              <thead>
                <tr className="border-b border-rule text-left text-small text-ink-2">
                  <th scope="col" className="py-2 font-medium">Predictor</th>
                  <th scope="col" className="py-2 text-right font-medium">MSE</th>
                  <th scope="col" className="py-2 text-right font-medium">R² vs naive</th>
                  <th scope="col" className="py-2 text-right font-medium">Hit rate</th>
                  <th scope="col" className="py-2 text-right font-medium">Rank IC</th>
                </tr>
              </thead>
              <tbody>
                {scores.map((s) => (
                  <tr key={s.k} className="border-b border-rule/70 last:border-0">
                    <th scope="row" className="py-2 text-left font-normal text-ink">{{ ridge: 'Ridge', random_forest: 'Random Forest', ensemble: 'Ensemble', naive: 'Naive average month' }[s.k]}</th>
                    <td className="py-2 text-right font-mono text-ink">{s.mse.toExponential(2)}</td>
                    <td className={cn('py-2 text-right font-mono', s.k === 'naive' || s.r2_vs_naive === null ? 'text-ink' : s.r2_vs_naive > 0 ? 'text-gain' : 'text-loss')}>
                      {s.k === 'naive' ? '0 (reference)' : s.r2_vs_naive === null ? 'n/a' : signedPct(s.r2_vs_naive, 2)}
                    </td>
                    <td className="py-2 text-right font-mono text-ink">{pct(s.hit_rate, 1)}</td>
                    <td className="py-2 text-right font-mono text-ink">{s.rank_ic === null ? 'n/a' : s.rank_ic.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-small text-ink-2">
            MSE is the prediction error on {d.horizon_days}-day returns. Hit rate is the share with the right sign; the naive guess also
            scores well because most months are up. Rank IC is the correlation between predicted and realised rank across stocks (0 is chance).
            Weights of the portfolio this fed: {Object.entries(weights).filter(([, w]) => w >= 0.005).map(([t, w]) => `${t} ${pct(w, 0)}`).join(', ')}.
          </p>
        </ChartFrame>
      </div>
    </div>
  );
}

function MLTab() {
  const results = usePortfolioStore((s) => s.results);
  const setMethod = usePortfolioStore((s) => s.setMethod);
  const navigate = useNavigate();
  const ml = results.ml;
  if (!ml?.mlDetails) {
    return (
      <Notice
        tone="info"
        title="Run the ML-Enhanced strategy to see its diagnostics"
        action={
          <Button size="sm" onClick={() => { setMethod('ml'); navigate('/app/optimize'); }}>
            Set up an ML run
          </Button>
        }
      >
        You will see the Ridge, Random Forest and ensemble forecasts, the blended expected returns, feature importance and the out-of-sample
        report card against a naive baseline. It needs at least three years of history.
      </Notice>
    );
  }
  return <MLDiagnostics d={ml.mlDetails} weights={ml.weights} />;
}

/** How each estimation method works, what it assumes, and the evidence for it. */
export default function StrategyLab() {
  return (
    <>
      <PageHeader
        title="Strategy Lab"
        lede="Every method InvestIQ uses, written out: the estimate, the maths, the assumptions, the evidence and where it breaks."
      />
      <Tabs defaultValue="methods">
        <TabsList aria-label="Strategy Lab sections">
          <TabsTrigger value="methods">Methods</TabsTrigger>
          <TabsTrigger value="ml">ML diagnostics</TabsTrigger>
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
        </TabsList>
        <TabsContent value="methods" className="flex flex-col gap-5">
          {STRATEGIES.map((s) => <StrategySheet key={s.id} s={s} />)}
        </TabsContent>
        <TabsContent value="ml">
          <MLTab />
        </TabsContent>
        <TabsContent value="evidence">
          <Evidence />
        </TabsContent>
      </Tabs>
    </>
  );
}

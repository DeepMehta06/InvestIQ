import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, CircleAlert } from 'lucide-react';
import SiteHeader from '@/components/marketing/SiteHeader';
import SiteFooter from '@/components/marketing/SiteFooter';
import Seal from '@/components/brand/Seal';
import Serial from '@/components/brand/Serial';
import Microprint from '@/components/brand/Microprint';
import Tex from '@/components/common/Tex';
import Notice from '@/components/common/Notice';
import FrontierChart, { FrontierLegend } from '@/components/charts/FrontierChart';
import AllocationBars from '@/components/charts/AllocationBars';
import Figure from '@/components/common/Figure';
import Magnet from '@/components/vendor/react-bits/Magnet';
import SplineBackdrop from '@/components/marketing/SplineScene';
import { Button } from '@/components/ui/button';
import { useLenis } from '@/hooks/useLenis';
import { apiService } from '@/services/apiService';
import { serialFor, weightsSeed } from '@/lib/guilloche';
import { pct, ratio, readableDate, signedPct, texPct } from '@/utils/format';
import { cn } from '@/lib/utils';
import type { OptimizeRequest, OptimizeResponseData } from '@/types';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const MIXES = [
  { id: 'equal', label: 'Equal split', weights: { AAPL: 0.2, JNJ: 0.2, KO: 0.2, MSFT: 0.2, XOM: 0.2 } },
  { id: 'defensive', label: 'Defensive tilt', weights: { AAPL: 0.08, JNJ: 0.34, KO: 0.36, MSFT: 0.12, XOM: 0.1 } },
  { id: 'growth', label: 'Growth tilt', weights: { AAPL: 0.31, JNJ: 0.07, KO: 0.05, MSFT: 0.42, XOM: 0.15 } },
] as const;

const PREVIEW: OptimizeRequest = {
  assets: ['AAPL', 'MSFT', 'JPM', 'KO', 'XOM'],
  start_date: '2021-01-01',
  end_date: '2025-01-01',
  method: 'historical',
  objective: 'max_sharpe',
  risk_free_rate: 0.05,
  target_return: null,
  bl_views: null,
  return_estimator: 'shrinkage',
};

function Certificate() {
  const [mix, setMix] = useState<(typeof MIXES)[number]['id']>('equal');
  const current = MIXES.find((m) => m.id === mix)!;
  const rows = Object.entries(current.weights).sort(([, a], [, b]) => b - a);
  return (
    <div className="hero-plate relative w-full">
      <Magnet padding={60} magnetStrength={18} maxOffset={8} tilt={2.5} wrapperClassName="block w-full" innerClassName="w-full">
        <div className="relative overflow-hidden rounded-xl border border-rule bg-plate shadow-lift">
          <div aria-hidden className="pointer-events-none absolute inset-2 rounded-lg border border-engraving/30" />
          <div className="relative grid gap-5 p-6 sm:grid-cols-[minmax(0,1fr)_9.5rem] sm:p-8">
            <div className="flex flex-col gap-1 sm:col-span-2 sm:flex-row sm:items-baseline sm:justify-between">
              <p className="font-display text-[1.35rem] italic text-ink">Certificate of allocation</p>
              <Serial value={serialFor(weightsSeed(current.weights))} />
            </div>
            <div className="flex items-center justify-center">
              <Seal
                key={mix}
                weights={current.weights}
                animate
                label={`Guilloche seal generated from the ${current.label.toLowerCase()} weights`}
                className="aspect-square w-full max-w-[19rem]"
              />
            </div>
            <div className="flex flex-col justify-center">
              <table className="w-full text-small">
                <caption className="pb-2 text-left text-micro text-ink-2">Coupon table</caption>
                <tbody>
                  {rows.map(([t, w]) => (
                    <tr key={t} className="border-b border-rule/80 last:border-0">
                      <th scope="row" className="py-1.5 text-left font-serial font-normal text-ink">{t}</th>
                      <td className="py-1.5 text-right font-mono text-ink">{pct(w, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sm:col-span-2">
              <Microprint />
            </div>
          </div>
        </div>
      </Magnet>
      <div className="mt-4 flex w-fit flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-paper/90 p-1 pr-3">
        <div role="radiogroup" aria-label="Illustrative allocation" className="flex rounded-md border border-rule bg-plate p-0.5">
          {MIXES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mix === m.id}
              onClick={() => setMix(m.id)}
              className={cn(
                'rounded px-3 py-1.5 text-small transition-colors',
                mix === m.id ? 'bg-intaglio text-on-intaglio' : 'text-ink-2 hover:text-ink',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="text-small text-ink-2">Illustrative weights. Each allocation engraves its own seal.</p>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative isolate">
      <SplineBackdrop />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14 lg:pb-24 lg:pt-16">
      <div className="flex flex-col items-start gap-7">
        <h1 className="font-display text-[clamp(2.5rem,4.05vw,4.25rem)] lg:[&_.hero-line>span]:whitespace-nowrap font-medium leading-[1.02] tracking-[-0.025em] text-ink">
          <span className="hero-line block overflow-hidden pb-1"><span className="block">Portfolio research</span></span>{' '}
          <span className="hero-line block overflow-hidden pb-1"><span className="block">with the working shown.</span></span>
        </h1>
        <p className="hero-fade max-w-xl text-[1.125rem] leading-relaxed text-ink-2">
          InvestIQ turns price history into an optimized allocation, measures its risk, tests it on data
          it has never seen, and writes out every formula with your own numbers.
        </p>
        <div className="hero-fade flex flex-wrap items-center gap-3">
          <Magnet padding={36} magnetStrength={6} maxOffset={6}>
            <Button size="lg" asChild>
              <Link to="/sign-up">Open a workspace<ArrowRight /></Link>
            </Button>
          </Magnet>
          <Button size="lg" variant="secondary" asChild>
            <Link to="/methodology">Read the methodology</Link>
          </Button>
        </div>
        <p className="hero-fade text-small text-ink-3">For research and learning. Not financial advice.</p>
      </div>
      <Certificate />
      <Microprint className="lg:col-span-2" />
      </div>
    </section>
  );
}

function usePreview() {
  const [data, setData] = useState<OptimizeResponseData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    setError(null);
    apiService
      .previewOptimize(PREVIEW, c.signal)
      .then(setData)
      .catch((e: unknown) => {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'The live preview failed.');
      });
    return () => c.abort();
  }, [attempt]);
  return { data, error, retry: () => setAttempt((n) => n + 1) };
}

function LivePreview({ preview }: { preview: ReturnType<typeof usePreview> }) {
  const { data, error, retry } = preview;
  return (
    <section id="product" className="scroll-mt-20 border-y border-rule bg-sunk/50">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-end">
          <h2 className="font-display text-display-sm font-medium leading-tight text-ink sm:text-[3rem]">
            A real result, computed as this page loaded
          </h2>
          <p className="max-w-xl text-base text-ink-2">
            Five large US stocks, four years of daily prices, shrinkage estimates of expected return, maximum Sharpe.
            The engine downloaded the prices, solved 500 frontier portfolios and returned this. Nothing below is a mock-up.
          </p>
        </div>
        <div className="preview-plate mt-10 rounded-xl border border-rule bg-plate p-4 shadow-plate sm:p-8">
          {error && (
            <Notice tone="caution" title="The live preview needs the InvestIQ API" action={<Button variant="secondary" size="sm" onClick={retry}>Try again</Button>}>
              {error} Start the backend and the result will draw here.
            </Notice>
          )}
          {!data && !error && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" aria-busy="true" role="status">
              <span className="sr-only">Running the optimization</span>
              <div className="skeleton h-[22rem]" />
              <div className="flex flex-col gap-3">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-6" />)}
              </div>
            </div>
          )}
          {data && (
            <div className="flex flex-col gap-8">
              <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                <Figure label="Expected return" value={signedPct(data.metrics.expected_return, 1)} tone="gain" hint="per year, in sample" />
                <Figure label="Volatility" value={pct(data.metrics.volatility, 1)} hint="per year" />
                <Figure label="Sharpe ratio" value={ratio(data.metrics.sharpe_ratio)} hint={`at a ${pct(PREVIEW.risk_free_rate, 0)} risk-free rate`} />
                <Figure label="Max drawdown" value={pct(data.metrics.max_drawdown, 1)} tone="loss" hint="worst fall in the window" />
              </dl>
              <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <FrontierChart
                    frontier={data.frontier}
                    maxSharpe={data.max_sharpe_point}
                    minVariance={data.min_variance_point}
                    portfolio={data.metrics}
                    portfolioWeights={data.weights}
                    assets={data.details.assets}
                    height={340}
                  />
                  <div className="mt-2"><FrontierLegend /></div>
                </div>
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <Seal weights={data.weights} animate label="Seal engraved from the optimized weights" className="size-24 shrink-0" />
                    <div className="flex flex-col gap-1">
                      <p className="font-display text-[1.35rem] italic leading-tight text-ink">Optimized weights</p>
                      <Serial value={serialFor(weightsSeed(data.weights))} />
                    </div>
                  </div>
                  <AllocationBars weights={data.weights} />
                  <p className="text-small text-ink-2">
                    {readableDate(data.details.period.start)} to {readableDate(data.details.period.end)},{' '}
                    <span className="font-mono">{data.details.trading_days}</span> trading days. In-sample: fitted to the same history it is measured on.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: 'Prices to returns', tex: 'r_{i,t} = \\frac{P_{i,t}}{P_{i,t-1}} - 1', text: 'Daily closes from Yahoo Finance become simple returns for any stock or ETF, including NSE and BSE listings.' },
  { title: 'Estimate the inputs', tex: '\\hat\\mu,\\; \\hat\\Sigma_{\\text{LW}}', text: 'Expected returns by sample mean, EWMA, shrinkage or an ML blend; covariance by Ledoit-Wolf shrinkage.' },
  { title: 'Optimize', tex: '\\max_w \\frac{w^\\top\\hat\\mu - r_f}{\\sqrt{w^\\top\\hat\\Sigma w}}', text: 'A convex solver finds the long-only, fully invested mix for the goal, plus a 500-point efficient frontier.' },
  { title: 'Measure the risk', tex: '\\mathrm{CVaR} = \\mathbb{E}\\,[\\,r \\mid r \\le \\mathrm{VaR}\\,]', text: 'Volatility, Sharpe, Sortino, drawdown, VaR, CVaR, correlation and each asset’s share of the risk.' },
  { title: 'Test on unseen data', tex: '\\begin{aligned} \\text{fit}\\ & [t{-}T,\\,t) \\\\ \\text{hold}\\ & [t,\\,t{+}h) \\end{aligned}', text: 'Walk-forward backtests refit every window and judge each method only on days it never saw.' },
];

function HowItWorks() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
      <h2 className="max-w-3xl font-display text-display-sm font-medium leading-tight text-ink sm:text-[3rem]">
        From prices to a portfolio you can defend
      </h2>
      <ol className="mt-12 grid gap-px overflow-hidden rounded-xl border border-rule bg-rule md:grid-cols-5">
        {STEPS.map((s, i) => (
          <li key={s.title} className="reveal flex flex-col gap-4 bg-paper p-5 lg:p-6">
            <span className="font-serial text-small text-bronze">{String(i + 1).padStart(2, '0')}</span>
            <h3 className="text-subheading text-ink">{s.title}</h3>
            <div className="flex h-[4.5rem] items-center text-[0.92rem] text-ink [&_.katex-display]:overflow-visible [&_.katex-display]:text-left [&>span]:overflow-visible"><Tex block tex={s.tex} /></div>
            <p className="text-body text-ink-2">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const METHODS = [
  ['Historical, sample mean', 'Plain average of past returns', 'Simple, transparent', 'Very noisy; concentrates weights', 'Available'],
  ['Historical, EWMA', 'Recent days weighted more', 'Reacts to change', 'Even noisier; chases trends', 'Available'],
  ['Historical, shrinkage', 'Averages pulled to a common mean', 'Damps lucky extremes', 'Also damps real differences', 'Available'],
  ['ML-Enhanced', 'Ridge + Random Forest forecast, blended with shrinkage', 'Scored out of sample against a naive guess', 'Often shows no skill; needs 3 years', 'Available'],
  ['Black-Litterman', 'Market equilibrium tilted by your views', 'Stable, intuitive inputs', 'Not built yet', 'Planned'],
];

function Methods() {
  return (
    <section className="border-y border-rule bg-plate">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.6fr)] lg:py-28">
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-display-sm font-medium leading-tight text-ink">Five ways to estimate the future, side by side</h2>
          <p className="text-base text-ink-2">
            The optimizer is only as good as its expected returns. InvestIQ lets you swap the estimator and see what changes, then
            test which one held up.
          </p>
          <Link to="/methodology" className="inline-flex items-center gap-1.5 text-body font-medium text-intaglio underline">
            Full methodology <ArrowRight className="size-4" />
          </Link>
        </div>
        <dl className="flex flex-col divide-y divide-rule border-y border-rule sm:hidden">
          {METHODS.map(([m, how, plus, minus, status]) => (
            <div key={m} className="flex flex-col gap-1.5 py-4">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-body font-semibold text-ink">{m}</dt>
                <dd className={cn('text-small', status === 'Planned' ? 'text-bronze' : 'text-intaglio')}>{status}</dd>
              </div>
              <dd className="text-body text-ink-2">{how}</dd>
              <dd className="text-small text-ink-2"><span className="text-ink">Strength: </span>{plus}</dd>
              <dd className="text-small text-ink-2"><span className="text-ink">Weakness: </span>{minus}</dd>
            </div>
          ))}
        </dl>
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[42rem] text-body">
            <thead>
              <tr className="border-b border-rule-strong text-left text-small text-ink-2">
                <th scope="col" className="py-3 pr-4 font-medium">Method</th>
                <th scope="col" className="py-3 pr-4 font-medium">How μ is estimated</th>
                <th scope="col" className="py-3 pr-4 font-medium">Strength</th>
                <th scope="col" className="py-3 pr-4 font-medium">Weakness</th>
                <th scope="col" className="py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {METHODS.map(([m, how, plus, minus, status]) => (
                <tr key={m} className="border-b border-rule last:border-0">
                  <th scope="row" className="py-3.5 pr-4 text-left font-medium text-ink">{m}</th>
                  <td className="py-3.5 pr-4 text-ink-2">{how}</td>
                  <td className="py-3.5 pr-4 text-ink-2">{plus}</td>
                  <td className="py-3.5 pr-4 text-ink-2">{minus}</td>
                  <td className={cn('py-3.5', status === 'Planned' ? 'text-bronze' : 'text-intaglio')}>{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Explainability({ data }: { data: OptimizeResponseData | null }) {
  const sharpe = useMemo(() => {
    if (!data) return 'S = \\frac{R_p - r_f}{\\sigma_p}';
    const m = data.metrics;
    return `S = \\frac{R_p - r_f}{\\sigma_p} = \\frac{${texPct(m.expected_return)} - ${texPct(0.05)}}{${texPct(m.volatility)}} = ${m.sharpe_ratio.toFixed(2)}`;
  }, [data]);
  return (
    <section className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:py-28">
      <div className="flex flex-col gap-5">
        <h2 className="font-display text-display-sm font-medium leading-tight text-ink sm:text-[3rem]">Every number explains itself</h2>
        <p className="text-base text-ink-2">
          Each figure links to a worked calculation: the idea in plain words, the formula in standard notation, and your own
          numbers substituted in. Risk is broken down asset by asset, so you can see which holding carries the danger.
        </p>
        <ul className="flex flex-col divide-y divide-rule border-y border-rule">
          {[
            ['Worked maths', 'Ten numbered steps from prices to CVaR, rendered with KaTeX.'],
            ['Risk decomposition', 'Euler contributions show each asset’s share of volatility next to its share of money.'],
            ['Honest ML', 'The model is scored against a naive guess on unseen months, and the app says when it loses.'],
          ].map(([t, d]) => (
            <li key={t} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
              <span className="text-body font-semibold text-ink">{t}</span>
              <span className="text-body text-ink-2">{d}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-4">
        <figure className="reveal rounded-xl border border-rule bg-plate p-6 shadow-plate">
          <figcaption className="text-small text-ink-2">
            {data ? 'The Sharpe ratio of the live result above, worked out' : 'The Sharpe ratio, as the app writes it out'}
          </figcaption>
          <div className="mt-4 overflow-x-auto rounded-md border border-rule bg-sunk px-4 py-4 text-[1.05rem]">
            <Tex block tex={sharpe} />
          </div>
          <p className="mt-4 text-body text-ink-2">
            Expected return minus the risk-free rate, divided by volatility: how much return each unit of risk buys.
          </p>
        </figure>
        <figure className="reveal rounded-xl border border-loss/30 bg-negative-dim p-6">
          <div className="flex gap-3">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-loss" />
            <div>
              <p className="text-body font-semibold text-ink">The model did not beat a plain guess</p>
              <p className="text-body text-ink-2">On months it had not seen, its error was larger than always guessing an average month.</p>
            </div>
          </div>
          <figcaption className="mt-3 border-t border-loss/20 pt-3 text-small text-ink-2">As the ML report card shows it when the model loses.</figcaption>
        </figure>
      </div>
    </section>
  );
}

function Capabilities() {
  const items = [
    ['Walk-forward backtesting', 'Every method refitted on rolling windows and held through unseen quarters, against an equal-weight baseline, with turnover reported.'],
    ['Strategy Lab', 'Methodology, assumptions, parameters and known limits of each estimator, plus Ridge, Random Forest and ensemble diagnostics.'],
    ['Sealed, saved analyses', 'Saved results keep their exact settings and full output, each marked with a seal engraved from its weights.'],
    ['Reports and exports', 'Structured research reports that print to PDF, with allocations and backtests as CSV and the full run as JSON.'],
  ];
  return (
    <section className="border-y border-rule bg-sunk/50">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <h2 className="max-w-3xl font-display text-display-sm font-medium leading-tight text-ink sm:text-[3rem]">Built for experiments you can repeat</h2>
        <dl className="mt-12 grid gap-x-12 gap-y-8 md:grid-cols-2">
          {items.map(([t, d]) => (
            <div key={t} className="reveal border-t border-rule-strong pt-5">
              <dt className="font-display text-[1.5rem] text-ink">{t}</dt>
              <dd className="mt-2 max-w-lg text-base text-ink-2">{d}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const RECORDED = [
  ['Historical, sample mean', 0.65, 0.55],
  ['Historical, EWMA', 0.71, 0.39],
  ['Historical, shrinkage', 0.63, 0.74],
  ['Equal weight', 0.71, 0.89],
  ['ML blended', 0.91, 0.6],
  ['ML raw forecast', 0.87, 0.72],
] as const;

function Research() {
  return (
    <section id="research" className="scroll-mt-20 mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-5">
          <h2 className="font-display text-display-sm font-medium leading-tight text-ink sm:text-[3rem]">What the evidence says, and what it does not</h2>
          <p className="text-base text-ink-2">
            The project’s own out-of-sample test, on two baskets from 2010 to 2025, came out mixed. Blending in machine learning
            helped on the US basket and lost to a plain equal split on the Indian one. InvestIQ reports that rather than hiding it.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-body text-ink-2 marker:text-loss">
            <li>Risk and return on a single result are in sample, and flattered by hindsight.</li>
            <li>No transaction costs, taxes or slippage are deducted.</li>
            <li>One risk-free rate for every market; no currency conversion.</li>
            <li>A few dozen test windows carry no significance test.</li>
          </ul>
        </div>
        <figure className="reveal rounded-xl border border-rule bg-plate p-5 shadow-plate sm:p-7">
          <figcaption className="text-small text-ink-2">
            Out-of-sample Sharpe ratio, about 42 rolling windows per basket (1008-day training, 63-day holding), maximum Sharpe, 5% risk-free rate.
            Source: docs/phases/PHASE_3.md.
          </figcaption>
          <table className="mt-4 w-full text-body">
            <thead>
              <tr className="border-b border-rule-strong text-left text-small text-ink-2">
                <th scope="col" className="py-2 font-medium">Strategy</th>
                <th scope="col" className="py-2 text-right font-medium">US basket</th>
                <th scope="col" className="py-2 text-right font-medium">India basket</th>
              </tr>
            </thead>
            <tbody>
              {RECORDED.map(([n, us, india]) => (
                <tr key={n} className="border-b border-rule last:border-0">
                  <th scope="row" className="py-2.5 text-left font-normal text-ink">{n}</th>
                  <td className={cn('py-2.5 text-right font-mono', us === 0.91 ? 'font-semibold text-ink' : 'text-ink-2')}>{us.toFixed(2)}</td>
                  <td className={cn('py-2.5 text-right font-mono', india === 0.89 ? 'font-semibold text-ink' : 'text-ink-2')}>{india.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-small text-ink-2">Bold marks the best in each basket. Large caps picked with hindsight: survivorship bias applies.</p>
        </figure>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="border-t border-rule bg-intaglio text-on-intaglio">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:py-24">
        <div className="flex flex-col items-start gap-6">
          <h2 className="font-display text-display-sm font-medium leading-tight sm:text-display-md">Run your first portfolio in under a minute</h2>
          <p className="max-w-lg text-base opacity-80">Create a workspace, pick a basket, and read every step of how the answer was reached.</p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" asChild className="bg-paper text-intaglio hover:bg-paper/90">
              <Link to="/sign-up">Open a workspace<ArrowRight /></Link>
            </Button>
            <Button size="lg" variant="ghost" asChild className="text-on-intaglio hover:bg-on-intaglio/10 hover:text-on-intaglio">
              <Link to="/sign-in">Sign in</Link>
            </Button>
          </div>
        </div>
        <Seal weights={{ IQ: 0.3, MU: 0.25, SIGMA: 0.25, W: 0.2 }} className="mx-auto aspect-square w-full max-w-[16rem] opacity-60 [&_g]:text-on-intaglio" />
      </div>
    </section>
  );
}

/** Public landing page. */
export default function Landing() {
  useLenis();
  const root = useRef<HTMLDivElement>(null);
  const preview = usePreview();

  useEffect(() => {
    document.title = 'InvestIQ | Portfolio research with the working shown';
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
        tl.from('.hero-line > span', { yPercent: 105, duration: 1.1, stagger: 0.09 })
          .from('.hero-fade', { y: 14, opacity: 0, duration: 0.8, stagger: 0.08 }, '-=0.75')
          .from('.hero-plate', { y: 24, opacity: 0, scale: 0.985, duration: 1.1 }, '-=0.9');
        gsap.from('.preview-plate', {
          clipPath: 'inset(0 0 100% 0 round 8px)',
          duration: 1.1,
          ease: 'expo.out',
          scrollTrigger: { trigger: '.preview-plate', start: 'top 82%', once: true },
        });
        gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
          gsap.from(el, { y: 18, opacity: 0, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} className="min-h-dvh">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded focus:bg-intaglio focus:px-3 focus:py-2 focus:text-on-intaglio">
        Skip to content
      </a>
      <SiteHeader />
      <main id="content">
        <Hero />
        <LivePreview preview={preview} />
        <HowItWorks />
        <Methods />
        <Explainability data={preview.data} />
        <Capabilities />
        <Research />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}

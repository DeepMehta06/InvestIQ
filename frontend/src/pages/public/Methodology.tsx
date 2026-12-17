import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import SiteHeader from '@/components/marketing/SiteHeader';
import SiteFooter from '@/components/marketing/SiteFooter';
import Tex from '@/components/common/Tex';
import Microprint from '@/components/brand/Microprint';
import { Button } from '@/components/ui/button';
import { useLenis } from '@/hooks/useLenis';

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: 'data',
    title: 'Data and returns',
    body: (
      <>
        <p>
          Daily closing prices come from Yahoo Finance through yfinance and are cached on the server. Each asset’s price
          series becomes simple returns, so a portfolio’s daily return is exactly the weighted sum of its assets’ returns.
          At least 252 trading days are required, and three years for the ML strategy.
        </p>
        <Formula tex="r_{i,t} = \frac{P_{i,t}}{P_{i,t-1}} - 1, \qquad r_{p,t} = \sum_i w_i\, r_{i,t}" />
      </>
    ),
  },
  {
    id: 'estimates',
    title: 'Expected returns and covariance',
    body: (
      <>
        <p>
          Three historical estimators of the expected-return vector μ are available: the sample mean; an exponentially
          weighted mean with a 63-day half-life; and a shrinkage estimator that pulls each mean toward the minimum-variance
          grand mean with an intensity computed from the data.
        </p>
        <Formula tex="\hat\mu^{\text{shrink}} = (1-s)\,\bar r + s\,\bar r_{\text{grand}}\mathbf{1},\qquad s = \min\!\Big(1,\ \frac{N+2}{(N+2) + T\,(\bar r - \bar r_{\text{grand}})^\top \hat\Sigma^{-1} (\bar r - \bar r_{\text{grand}})}\Big)" />
        <p>
          Covariance uses Ledoit-Wolf shrinkage of the sample covariance, which is better conditioned than the raw
          estimate with a few years of data. Both are annualised with 252 trading days.
        </p>
      </>
    ),
  },
  {
    id: 'optimizer',
    title: 'The optimizer',
    body: (
      <>
        <p>
          Portfolios are long-only and fully invested. The minimum-variance and target-return problems are quadratic
          programs; maximum Sharpe is made convex by the substitution <Tex tex="y = k\,w" />. All are solved with cvxpy and
          the Clarabel solver. The efficient frontier is 500 minimum-variance portfolios swept from the minimum-variance
          return to the highest single-asset return.
        </p>
        <Formula tex="\min_w\; w^\top\Sigma w \quad \text{s.t.}\quad \mathbf{1}^\top w = 1,\; w \ge 0\; \big[,\; w^\top\mu = R^*\big]" />
      </>
    ),
  },
  {
    id: 'risk',
    title: 'Risk measures',
    body: (
      <>
        <p>
          Expected return, volatility and Sharpe come from the estimates the optimizer used. Sortino, maximum drawdown,
          historical VaR and CVaR come from the daily return path of the fixed-weight portfolio over the same history, so
          they are in-sample and optimistic. Risk contributions use the Euler decomposition, which adds up exactly to
          portfolio volatility.
        </p>
        <Formula tex="\sigma_p = \sqrt{w^\top\Sigma w},\qquad RC_i = \frac{w_i\,(\Sigma w)_i}{\sigma_p},\qquad \sum_i RC_i = \sigma_p" />
        <Formula tex="\mathrm{VaR}_{95} = Q_{0.05}(r_p),\qquad \mathrm{CVaR}_{95} = \mathbb{E}\big[r_p \mid r_p \le \mathrm{VaR}_{95}\big]" />
      </>
    ),
  },
  {
    id: 'ml',
    title: 'ML-enhanced expected returns',
    body: (
      <>
        <p>
          One pooled model learns from every (date, stock) row using eight leak-free features: trailing returns over 5, 21,
          63 and 126 days, 21- and 63-day volatility, the 20/60-day trend and the distance from the one-year high. The label
          is the next 21 trading days’ compounded return. Ridge regression and a Random Forest are validated with five
          expanding walk-forward folds and a 21-day purge, ensembled with weights proportional to inverse out-of-sample error,
          and scored against a naive average-month baseline.
        </p>
        <Formula tex="\hat\mu_i = (1-b)\,\hat\mu_i^{\text{shrink}} + b\cdot\frac{252}{21}\big(\alpha\,\hat f_i^{\text{ridge}} + (1-\alpha)\,\hat f_i^{\text{forest}}\big),\qquad \alpha = \frac{1/\mathrm{MSE}_{\text{ridge}}}{1/\mathrm{MSE}_{\text{ridge}} + 1/\mathrm{MSE}_{\text{forest}}}" />
        <p>
          The forecast is blended rather than used raw because mean-variance optimization amplifies errors in μ. The model is
          not guaranteed to help, and the product reports when it does not beat the baseline.
        </p>
      </>
    ),
  },
  {
    id: 'backtest',
    title: 'Walk-forward evaluation',
    body: (
      <>
        <p>
          Backtests fit each strategy on a training window only (504 trading days by default), hold the weights unchanged for
          the next window (63 days), then roll forward. Holding-period returns are stitched together and annualised. An
          equal-weight basket is the baseline. Turnover is reported at each rebalance; transaction costs are not deducted.
        </p>
      </>
    ),
  },
  {
    id: 'limits',
    title: 'Limitations',
    body: (
      <ul className="list-disc space-y-2 pl-5 marker:text-loss">
        <li>Single-run risk figures are in sample. Only backtests and the ML report card are out of sample.</li>
        <li>No transaction costs, taxes, short selling or leverage.</li>
        <li>One risk-free rate for every market and no currency conversion across listings.</li>
        <li>Walk-forward results use a few dozen windows and carry no significance test; asset lists chosen today introduce survivorship bias.</li>
        <li>Black-Litterman is planned and not yet available.</li>
        <li>InvestIQ is an educational research tool and does not give financial advice.</li>
      </ul>
    ),
  },
];

function Formula({ tex }: { tex: string }) {
  return (
    <div className="overflow-x-auto rounded-md border border-rule bg-plate px-4 py-3">
      <Tex block tex={tex} />
    </div>
  );
}

/** Public methodology: data, estimators, optimizer, risk, ML and evaluation, with formulas. */
export default function Methodology() {
  useLenis();
  useEffect(() => {
    document.title = 'Methodology | InvestIQ';
  }, []);
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <header className="max-w-3xl">
          <h1 className="font-display text-display-sm font-medium leading-tight text-ink sm:text-display-md">Methodology</h1>
          <p className="mt-4 text-[1.125rem] leading-relaxed text-ink-2">
            How InvestIQ goes from prices to a portfolio, what each figure means, and where the method stops being reliable.
          </p>
        </header>
        <Microprint className="mt-10" />
        <div className="mt-10 grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav aria-label="On this page" className="hidden lg:block">
            <ol className="sticky top-24 flex flex-col gap-1 text-body">
              {SECTIONS.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="flex gap-3 rounded px-2 py-1.5 text-ink-2 hover:bg-tint hover:text-ink">
                    <span className="font-serial text-small text-bronze">{i + 1}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="flex max-w-3xl flex-col gap-14">
            {SECTIONS.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="flex items-baseline gap-3 font-display text-[1.9rem] font-medium text-ink">
                  <span className="font-serial text-small text-bronze">{i + 1}</span>
                  {s.title}
                </h2>
                <div className="mt-4 flex flex-col gap-4 [&>p]:max-w-[60ch] [&>ul]:max-w-[60ch] text-base leading-relaxed text-ink-2">{s.body}</div>
              </section>
            ))}
            <div className="flex flex-wrap gap-3 border-t border-rule pt-8">
              <Button size="lg" asChild>
                <Link to="/sign-up">Try it on your own assets</Link>
              </Button>
              <Button size="lg" variant="secondary" asChild>
                <Link to="/">Back to the overview</Link>
              </Button>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

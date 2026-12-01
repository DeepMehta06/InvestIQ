import Tex from '../common/Tex';
import { usePortfolioStore } from '../../store/usePortfolioStore';
import { pct, readableDate, signedPct, texPct } from '../../utils/format';
import type { PortfolioResult } from '../../types';

interface StepProps {
  /** Position in the calculation sequence, starting at 1 */
  n: number;
  /** Short plain-language name of what this step works out */
  title: string;
  /** Explanation, formula, and worked numbers for the step */
  children: React.ReactNode;
}

/** One numbered stage of the calculation. The order matters, so numbering carries meaning. */
function Step({ n, title, children }: StepProps) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 border-t border-border py-5 first:border-t-0">
      <span className="font-mono text-body text-secondary">{n}</span>
      <div className="flex max-w-3xl flex-col gap-3">
        <h3 className="text-body font-semibold text-primary">{title}</h3>
        {children}
      </div>
    </li>
  );
}

interface FormulaProps {
  /** LaTeX for the formula and its worked numbers */
  tex: string;
}

/** Shaded block that holds one formula so it stands apart from the prose. */
function Formula({ tex }: FormulaProps) {
  return (
    <div className="rounded-md border border-border bg-surface-raised px-4 py-2">
      <Tex tex={tex} block />
    </div>
  );
}

/** Plain-language paragraph with a readable line length. */
function Prose({ children }: { children: React.ReactNode }) {
  return <p className="text-body text-secondary">{children}</p>;
}

const ESTIMATOR_TEXT: Record<PortfolioResult['returnEstimator'], string> = {
  sample:
    "Each stock's yearly return is its average daily change, multiplied by the number of trading days in a year.",
  ewma: "Each stock's yearly return is a weighted average of its daily changes, where recent days count more than old ones, multiplied by the trading days in a year.",
  shrinkage:
    "Each stock's yearly return is its average daily change times the trading days in a year, then pulled part of the way toward the average of all your stocks. That damps returns that only looked extreme by luck.",
};

/**
 * Walks through how every headline number was produced, using the user's own
 * results. Each step gives the idea in plain words, the formula in LaTeX
 * (rendered with KaTeX), and the actual numbers substituted in.
 */
export default function ExplainPanel() {
  const { activeResult } = usePortfolioStore();
  if (!activeResult) return null;

  const { metrics: m, details: d, returnEstimator, shrinkageIntensity } = activeResult;
  const held = [...d.assets].filter((a) => a.weight >= 0.0005).sort((a, b) => b.weight - a.weight);
  const table = [...d.assets].sort((a, b) => b.weight - a.weight);

  const terms = held.map((a) => `${texPct(a.weight)} \\times ${texPct(a.expected_return)}`);
  const termRows: string[] = [];
  for (let i = 0; i < terms.length; i += 2) termRows.push(terms.slice(i, i + 2).join(' + '));
  const sumTex =
    termRows.length > 1
      ? `\\begin{aligned} R_p &= ${termRows.join(' \\\\ &\\quad + ')} \\\\ &= ${texPct(m.expected_return)} \\end{aligned}`
      : `R_p = ${termRows[0] ?? '0'} = ${texPct(m.expected_return)}`;

  const averageSwing = held.reduce((sum, a) => sum + a.weight * a.volatility, 0);
  const saved = averageSwing - m.volatility;
  const tail = 1 - d.var_confidence;
  const tailPct = Math.round(tail * 100);
  const oneInN = Math.round(1 / tail);
  const confidencePct = Math.round(d.var_confidence * 100);

  return (
    <section aria-labelledby="explain-heading" className="mt-6">
      <details open className="group">
        <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 rounded-md py-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent">
          <h2 id="explain-heading" className="text-heading text-primary">
            How these numbers were calculated
          </h2>
          <span className="text-small text-secondary group-open:hidden">Show</span>
          <span className="hidden text-small text-secondary group-open:inline">Hide</span>
        </summary>

        <p className="mt-1 max-w-3xl text-body text-secondary">
          Everything below uses your own choices and results. Formulas are written in standard math
          notation (LaTeX); each one is followed by what its symbols mean and your actual numbers.
        </p>

        <ol className="mt-4 list-none p-0">
          <Step n={1} title="The price history we studied">
            <Prose>
              We took the daily closing prices of your {d.assets.length} stocks from{' '}
              <span className="font-mono text-primary">{readableDate(d.period.start)}</span> to{' '}
              <span className="font-mono text-primary">{readableDate(d.period.end)}</span>, which is{' '}
              <span className="font-mono text-primary">{d.trading_days}</span> trading days of data.
              Each day's price was turned into a daily change, for example a rise from 100 to 101 is
              a change of +1%.
            </Prose>
            <Formula tex={'r_{i,t} = \\dfrac{P_{i,t}}{P_{i,t-1}} - 1'} />
            <Prose>
              Here <Tex tex="r_{i,t}" /> is stock <Tex tex="i" />
              's change on day <Tex tex="t" />, and <Tex tex="P_{i,t}" /> is its price that day.
            </Prose>
          </Step>

          <Step n={2} title="What we learned about each stock">
            <Prose>{ESTIMATOR_TEXT[returnEstimator]}</Prose>
            <Formula
              tex={
                returnEstimator === 'sample'
                  ? `\\mu_i = ${d.trading_days_per_year} \\times \\bar{r}_i`
                  : returnEstimator === 'ewma'
                    ? `\\mu_i = ${d.trading_days_per_year} \\times \\sum_t \\omega_t\\, r_{i,t}`
                    : `\\mu_i = ${d.trading_days_per_year} \\times \\big[(1-s)\\,\\bar{r}_i + s\\,\\bar{r}_{\\text{all}}\\big]`
              }
            />
            <Prose>
              <Tex tex={'\\mu_i'} /> is stock <Tex tex="i" />
              's expected yearly return.
              {returnEstimator === 'ewma' && (
                <>
                  {' '}
                  The weights <Tex tex={'\\omega_t'} /> add up to 1 and shrink the older the day is.
                </>
              )}
              {returnEstimator === 'shrinkage' && shrinkageIntensity !== null && (
                <>
                  {' '}
                  Here <Tex tex="s" /> was worked out from the data as{' '}
                  <span className="font-mono text-primary">{pct(shrinkageIntensity, 1)}</span>.
                </>
              )}{' '}
              The yearly swing <Tex tex={'\\sigma_i'} /> of each stock is how widely its daily
              changes spread out, scaled to a year. The table shows both, next to how much of your
              money the engine put in each stock.
            </Prose>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] border-collapse text-body">
                <caption className="sr-only">Per-stock inputs and your allocation</caption>
                <thead>
                  <tr className="border-b border-border text-left text-small text-secondary">
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Stock
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">
                      Your money <Tex tex={'(w_i)'} />
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">
                      Yearly return <Tex tex={'(\\mu_i)'} />
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Yearly swing <Tex tex={'(\\sigma_i)'} />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {table.map((a) => (
                    <tr key={a.ticker} className="border-b border-border/60 last:border-0">
                      <th
                        scope="row"
                        className="py-2 pr-4 text-left font-mono font-medium text-primary"
                      >
                        {a.ticker}
                      </th>
                      <td className="py-2 pr-4 text-right font-mono text-primary">
                        {pct(a.weight)}
                      </td>
                      <td className="py-2 pr-4 text-right font-mono text-primary">
                        {signedPct(a.expected_return)}
                      </td>
                      <td className="py-2 text-right font-mono text-primary">
                        {pct(a.volatility)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Step>

          <Step n={3} title="Expected return of the whole portfolio">
            <Prose>
              The portfolio's expected return is each stock's return, weighted by how much money is
              in it, added up.
            </Prose>
            <Formula tex={'R_p = \\sum_i w_i\\,\\mu_i'} />
            <Formula tex={sumTex} />
            <Prose>
              Your portfolio's expected yearly return is{' '}
              <span className="font-mono text-primary">{signedPct(m.expected_return)}</span>. Stocks
              with no money in them are left out of the sum.
            </Prose>
          </Step>

          <Step n={4} title="Volatility: how bumpy the ride is">
            <Prose>
              Volatility is not a simple average of the stocks' swings. When one stock falls while
              another rises, they cancel out, so a mix is usually calmer than its parts. The
              calculation therefore also uses how each pair of stocks moves together, collected in a
              table <Tex tex={'\\Sigma'} /> (the covariance matrix).
            </Prose>
            <Formula tex={'\\sigma_p = \\sqrt{\\,w^{\\top}\\,\\Sigma\\,w\\,}'} />
            <Prose>
              <Tex tex="w" /> is the list of your weights. Result:{' '}
              <span className="font-mono text-primary">{pct(m.volatility)}</span> a year.
            </Prose>
            <Formula
              tex={`\\underbrace{\\sum_i w_i\\,\\sigma_i}_{\\text{if stocks moved in lockstep}} = ${texPct(averageSwing)} \\qquad \\text{vs} \\qquad \\sigma_p = ${texPct(m.volatility)}`}
            />
            <Prose>
              {saved > 0.0005 ? (
                <>
                  Mixing the stocks removed{' '}
                  <span className="font-mono text-primary">{pct(saved)}</span> of swing compared
                  with holding them as one block. That gap is the benefit of diversification.
                </>
              ) : (
                <>
                  These stocks moved closely together here, so mixing them removed almost no swing.
                </>
              )}
            </Prose>
          </Step>

          <Step n={5} title="Sharpe ratio: reward for each unit of risk">
            <Prose>
              We first take the return above what a risk-free deposit would pay (assumed{' '}
              <span className="font-mono text-primary">{pct(d.risk_free_rate)}</span> a year), then
              divide by the volatility. A higher Sharpe ratio means more reward for each bit of
              bumpiness you accept.
            </Prose>
            <Formula
              tex={`\\text{Sharpe} = \\dfrac{R_p - R_f}{\\sigma_p} = \\dfrac{${texPct(m.expected_return)} - ${texPct(d.risk_free_rate)}}{${texPct(m.volatility)}} = ${m.sharpe_ratio.toFixed(2)}`}
            />
            <Prose>
              <Tex tex={'R_f'} /> is the risk-free rate. Percentages are shown rounded, so redoing
              the sum by hand can differ in the last digit.
            </Prose>
          </Step>

          <Step n={6} title="Max drawdown: the worst fall from a peak">
            <Prose>
              Imagine you had held this exact mix over the whole period. On each day, compare its
              value with the highest value reached so far. The biggest drop below that high is the
              max drawdown.
            </Prose>
            <Formula
              tex={'\\text{MDD} = \\min_t \\left( \\dfrac{V_t}{\\max_{s \\le t} V_s} - 1 \\right)'}
            />
            <Prose>
              <Tex tex={'V_t'} /> is what one unit invested at the start would be worth on day{' '}
              <Tex tex="t" />. Your result:{' '}
              <span className="font-mono text-primary">{pct(m.max_drawdown)}</span>, falling from a
              peak on{' '}
              <span className="font-mono text-primary">
                {readableDate(d.max_drawdown_peak_date)}
              </span>{' '}
              to a low on{' '}
              <span className="font-mono text-primary">
                {readableDate(d.max_drawdown_trough_date)}
              </span>
              .
            </Prose>
          </Step>

          <Step n={7} title="VaR and CVaR: how bad a bad day gets">
            <Prose>
              Sort every day's portfolio change from worst to best. On the worst {tailPct}% of days
              (about 1 day in {oneInN}) the mix lost at least the Value at Risk (VaR). The
              Conditional VaR (CVaR) is the average loss across those worst days.
            </Prose>
            <Formula
              tex={`\\begin{aligned} \\text{VaR}_{${confidencePct}\\%} &= \\text{the ${tailPct}th percentile of daily returns} \\\\ \\text{CVaR}_{${confidencePct}\\%} &= \\text{the average of the days at or below VaR} \\end{aligned}`}
            />
            <Formula
              tex={`\\text{VaR}_{${confidencePct}\\%} = ${texPct(m.var_95)} \\qquad \\text{CVaR}_{${confidencePct}\\%} = ${texPct(m.cvar_95)}`}
            />
            <Prose>
              In this data, <span className="font-mono text-primary">{d.days_beyond_var}</span> of
              the <span className="font-mono text-primary">{d.trading_days}</span> days were at or
              below the VaR line. The single worst day was{' '}
              <span className="font-mono text-primary">{pct(d.worst_day)}</span> and the best day{' '}
              <span className="font-mono text-primary">{signedPct(d.best_day)}</span>.
            </Prose>
          </Step>
        </ol>

        <p className="mt-2 max-w-3xl border-t border-border pt-4 text-body text-secondary">
          <span className="font-semibold text-primary">Read these as history, not a forecast.</span>{' '}
          The weights were chosen using the same {d.trading_days} days that the risk numbers are
          measured on, so the results look better than they would on unseen future data. Expected
          return and volatility are model estimates; drawdown, VaR and CVaR come from the day-by-day
          history.
        </p>
      </details>
    </section>
  );
}

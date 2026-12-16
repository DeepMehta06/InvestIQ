import Tex from '../common/Tex';
import Step from './explain/Step';
import Formula from './explain/Formula';
import Prose from './explain/Prose';
import { count, pct, readableDate, signedPct, texPct } from '../../utils/format';
import { featureLabel, formatFeature } from '../../utils/ml';
import type { MLDetails, PortfolioResult } from '../../types';

interface MLExplainStepsProps {
  /** Number given to the first step this component renders */
  startAt: number;
  /** ML forecast block returned by the backend */
  details: MLDetails;
  /** Full result, used to find the stock holding the most money for the worked example */
  result: PortfolioResult;
}

/** Share of a model's weight formatted for LaTeX with one decimal. */
const weightTex = (value: number) => texPct(value, 1);

/**
 * The four numbered steps that explain the ML forecast: the clues, the two
 * models' forecasts, the mix with history, and the accuracy report card. The
 * stock with the most money in it is used for every worked example.
 */
export default function MLExplainSteps({ startAt, details, result }: MLExplainStepsProps) {
  const focus = [...details.stocks].sort(
    (a, b) => (result.weights[b.ticker] ?? 0) - (result.weights[a.ticker] ?? 0),
  )[0];
  if (!focus) return null;

  const { model_weights: w, validation: v, horizon_days: h, blend_weight: b } = details;
  const featureNames = Object.keys(focus.features);
  const ensemble = v.scores.ensemble;
  const naive = v.scores.naive;
  const factor = details.annualisation_factor.toFixed(1);
  const tradingDays = Math.round(h * details.annualisation_factor);

  return (
    <>
      <Step n={startAt} title="The clues the model studies">
        <Prose>
          For every stock on every past day, the model is shown eight clues about how the stock had
          behaved recently, and is told what the stock actually did over the next {h} trading days
          (about a month). Each clue only uses prices up to that day, so the model is never shown
          the future it is being asked to predict.
        </Prose>
        <Formula
          tex={
            '\\begin{aligned} \\text{move}_n &= \\dfrac{P_t}{P_{t-n}} - 1 \\\\ \\text{bumpiness}_n &= \\text{spread of the last } n \\text{ daily changes} \\\\ \\text{trend} &= \\dfrac{\\text{average price, last 20 days}}{\\text{average price, last 60 days}} - 1 \\\\ \\text{distance below high} &= \\dfrac{P_t}{\\text{highest price, last 252 days}} - 1 \\end{aligned}'
          }
        />
        <Prose>
          Here <Tex tex="P_t" /> is the price on day <Tex tex="t" /> and <Tex tex="n" /> is how many
          days back the clue looks. These are today's clues for your stocks, as of{' '}
          <span className="font-mono text-primary">{readableDate(details.as_of)}</span>:
        </Prose>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-body">
            <caption className="sr-only">Clue values for each stock on the forecast date</caption>
            <thead>
              <tr className="border-b border-border text-left text-small text-secondary">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Clue
                </th>
                {details.stocks.map((s) => (
                  <th key={s.ticker} scope="col" className="py-2 pr-4 text-right font-mono font-medium">
                    {s.ticker}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {featureNames.map((name) => (
                <tr key={name} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 pr-4 text-left font-medium text-secondary">
                    {featureLabel(name)}
                  </th>
                  {details.stocks.map((s) => (
                    <td key={s.ticker} className="py-2 pr-4 text-right font-mono text-primary">
                      {formatFeature(name, s.features[name] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Step>

      <Step n={startAt + 1} title="What the two models forecast">
        <Prose>
          Two different models studied the same past examples. Ridge learns one straight-line rule
          that turns the clues into a forecast. The random forest asks hundreds of yes-or-no
          questions about the clues and averages the answers, so it can pick up rules that are not
          straight lines. Their forecasts are combined, giving more weight to whichever one was more
          accurate on months it had not seen: Ridge{' '}
          <span className="font-mono text-primary">{pct(w.ridge, 1)}</span>, forest{' '}
          <span className="font-mono text-primary">{pct(w.random_forest, 1)}</span>.
        </Prose>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-body">
            <caption className="sr-only">Each model's forecast for the next {h} trading days</caption>
            <thead>
              <tr className="border-b border-border text-left text-small text-secondary">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Stock
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Ridge <Tex tex={'(\\hat r_R)'} />
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Forest <Tex tex={'(\\hat r_F)'} />
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Combined <Tex tex={'(\\hat r)'} />
                </th>
              </tr>
            </thead>
            <tbody>
              {details.stocks.map((s) => (
                <tr key={s.ticker} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 pr-4 text-left font-mono font-medium text-primary">
                    {s.ticker}
                  </th>
                  <td className="py-2 pr-4 text-right font-mono text-primary">
                    {signedPct(s.ridge, 2)}
                  </td>
                  <td className="py-2 pr-4 text-right font-mono text-primary">
                    {signedPct(s.random_forest, 2)}
                  </td>
                  <td className="py-2 text-right font-mono text-primary">
                    {signedPct(s.ensemble, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Prose>
          These are forecasts of each stock's change over the next {h} trading days. Worked example
          for <span className="font-mono text-primary">{focus.ticker}</span>, the stock holding the
          most of your money:
        </Prose>
        <Formula
          tex={`\\hat r = w_R\\,\\hat r_R + w_F\\,\\hat r_F = ${weightTex(w.ridge)} \\times ${texPct(focus.ridge, 3)} + ${weightTex(w.random_forest)} \\times ${texPct(focus.random_forest, 3)} = ${texPct(focus.ensemble, 3)}`}
        />
        <Prose>
          To compare with yearly figures, the {h}-day forecast is scaled up to a year by the number
          of such periods in a year, <Tex tex={`${tradingDays} \\div ${h}`} /> ={' '}
          <span className="font-mono text-primary">{factor}</span>:
        </Prose>
        <Formula
          tex={`\\mu_{\\text{model}} = \\hat r \\times \\dfrac{${tradingDays}}{${h}} = ${texPct(focus.ensemble, 3)} \\times ${factor} = ${texPct(focus.ml_annual_return, 2)}`}
        />
      </Step>

      <Step n={startAt + 2} title="Mixing the model with history">
        <Prose>
          Forecasts of stock prices are noisy, and the optimizer tends to bet heavily on whichever
          stock looks best, noisy or not. So the model's yearly figure is mixed with the cautious
          historical estimate from step 2 instead of being used alone. You set the mix with the
          slider: the model gets <span className="font-mono text-primary">{pct(b, 0)}</span>, history
          gets <span className="font-mono text-primary">{pct(1 - b, 0)}</span>.
        </Prose>
        <Formula
          tex={`\\mu = (1-b)\\,\\mu_{\\text{past}} + b\\,\\mu_{\\text{model}} = ${texPct(1 - b, 0)} \\times ${texPct(focus.historical_annual_return, 2)} + ${texPct(b, 0)} \\times ${texPct(focus.ml_annual_return, 2)} = ${texPct(focus.blended_annual_return, 2)}`}
        />
        <Prose>
          That is the expected yearly return the optimizer used for{' '}
          <span className="font-mono text-primary">{focus.ticker}</span>. Every other stock is mixed
          the same way, and the rest of the calculation continues exactly as it does for the
          Historical strategy.
        </Prose>
      </Step>

      <Step n={startAt + 3} title="How accurate was the model?">
        <Prose>
          To check the model honestly, the history was cut into time blocks. In each round it
          learned from the past only and then predicted a later block it had never seen, which
          covered <span className="font-mono text-primary">{count(v.n_test_rows)}</span> stock-days
          from <span className="font-mono text-primary">{readableDate(v.test_start)}</span> to{' '}
          <span className="font-mono text-primary">{readableDate(v.test_end)}</span>. Its forecasts
          were compared with a plain guess: always predict the average month seen in the learning
          period.
        </Prose>
        <Formula
          tex={`\\text{skill} = 1 - \\dfrac{\\text{error of the model}}{\\text{error of the average-month guess}} = 1 - \\dfrac{${ensemble.mse.toFixed(6)}}{${naive.mse.toFixed(6)}} = ${ensemble.r2_vs_naive === null ? '\\text{n/a}' : texPct(ensemble.r2_vs_naive, 1)}`}
        />
        <Prose>
          Error here is the average squared miss. Skill above 0% means the model was closer to what
          happened than the plain guess; below 0% means it was further away. The error figures are
          rounded, so redoing the division by hand can differ in the last digit.
        </Prose>
        <Formula
          tex={`\\text{direction hit rate} = \\dfrac{\\text{stock-days the forecast pointed the right way}}{\\text{stock-days checked}} = ${texPct(ensemble.hit_rate, 1)}`}
        />
        <Prose>
          The plain guess scored <span className="font-mono text-primary">{pct(naive.hit_rate, 1)}</span>{' '}
          on direction, because most months are up. A model only adds something here if it beats
          that. The last measure asks whether the model put your stocks in the right order, best
          performer to worst, on each day. It runs from −1 (reversed) through 0 (no better than
          chance) to +1 (perfect).
          {ensemble.rank_ic !== null ? (
            <>
              {' '}
              Yours scored{' '}
              <span className="font-mono text-primary">{ensemble.rank_ic.toFixed(2)}</span>.
            </>
          ) : (
            ' It needs at least three stocks, so it is not shown here.'
          )}
        </Prose>
        <Prose>
          Neighbouring months overlap, so there are fewer truly independent checks than the count of
          stock-days suggests. Treat these scores as a guide, not as proof either way.
        </Prose>
      </Step>
    </>
  );
}

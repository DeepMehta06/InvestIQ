import { CircleAlert, CircleCheck, Scale } from 'lucide-react';
import InfoTip from '../common/InfoTip';
import { usePortfolioStore } from '../../store/usePortfolioStore';
import { count, pct, readableDate, signedPct } from '../../utils/format';
import { featureLabel, skillVerdict } from '../../utils/ml';
import type { MLDetails, MLModelName, MLScore } from '../../types';
import type { SkillVerdict } from '../../utils/ml';

const VERDICT_STYLE: Record<
  SkillVerdict,
  { box: string; icon: string; Icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  better: { box: 'border-positive', icon: 'text-positive', Icon: CircleCheck },
  same: { box: 'border-border', icon: 'text-secondary', Icon: Scale },
  worse: { box: 'border-warning', icon: 'text-warning', Icon: CircleAlert },
};

const SCORE_ROWS: { key: MLModelName; label: string }[] = [
  { key: 'ridge', label: 'Ridge (straight-line rule)' },
  { key: 'random_forest', label: 'Random forest (yes/no questions)' },
  { key: 'ensemble', label: 'Both combined, used here' },
  { key: 'naive', label: 'Plain guess: an average month' },
];

interface VerdictProps {
  /** ML forecast block from the latest result */
  details: MLDetails;
}

/** Plain-language summary of whether the model beat a naive guess on unseen months. */
function Verdict({ details }: VerdictProps) {
  const { validation: v, blend_weight: blend } = details;
  const r2 = v.scores.ensemble.r2_vs_naive;
  const verdict = skillVerdict(r2);
  const { box, icon, Icon } = VERDICT_STYLE[verdict];
  const size = r2 === null ? null : pct(Math.abs(r2), 1);

  const copy = {
    better: {
      title: 'The model beat a plain guess',
      body: `On months it had not seen, its forecasts were ${size} closer to what actually happened than always guessing an average month.`,
    },
    same: {
      title: 'The model did about as well as a plain guess',
      body: 'On months it had not seen, it was no more accurate than always guessing an average month, so it added little.',
    },
    worse: {
      title: 'The model did not beat a plain guess',
      body: `On months it had not seen, its error was ${size} larger than always guessing an average month.`,
    },
  }[verdict];

  return (
    <div className={`flex gap-3 rounded-lg border bg-surface p-4 ${box}`}>
      <Icon size={20} className={`mt-0.5 flex-shrink-0 ${icon}`} />
      <div className="flex max-w-3xl flex-col gap-1">
        <h3 className="text-subheading text-primary font-semibold">{copy.title}</h3>
        <p className="text-body text-secondary">{copy.body}</p>
        <p className="text-body text-secondary">
          The model's forecast counts for{' '}
          <span className="font-mono text-primary">{pct(blend, 0)}</span> of each stock's expected
          return here and past averages for the other{' '}
          <span className="font-mono text-primary">{pct(1 - blend, 0)}</span>, as set by the Model
          Blend slider. Checked on{' '}
          <span className="font-mono text-primary">{count(v.n_test_rows)}</span> stock-days from{' '}
          <span className="font-mono text-primary">{readableDate(v.test_start)}</span> to{' '}
          <span className="font-mono text-primary">{readableDate(v.test_end)}</span>.
        </p>
      </div>
    </div>
  );
}

interface ScoreCellsProps {
  /** Accuracy scores for one predictor */
  score: MLScore;
  /** True for the plain-guess baseline, whose skill is zero by definition */
  isBaseline: boolean;
}

/** The three accuracy cells of one report-card row. */
function ScoreCells({ score, isBaseline }: ScoreCellsProps) {
  const skill = score.r2_vs_naive;
  const tone =
    isBaseline || skill === null || skill === 0
      ? 'text-primary'
      : skill > 0
        ? 'text-positive'
        : 'text-negative';
  return (
    <>
      <td className={`py-2 pr-4 text-right font-mono ${tone}`}>
        {isBaseline ? '0.0%' : skill === null ? 'n/a' : signedPct(skill, 1)}
      </td>
      <td className="py-2 pr-4 text-right font-mono text-primary">{pct(score.hit_rate, 1)}</td>
      <td className="py-2 text-right font-mono text-primary">
        {score.rank_ic === null ? 'n/a' : score.rank_ic.toFixed(2)}
      </td>
    </>
  );
}

/**
 * Results block for the ML-Enhanced strategy: whether the model beat a plain
 * guess on unseen months, what it forecast for each stock, how that was mixed
 * with past averages, its full report card, and which clues it leaned on.
 * Renders nothing for other strategies.
 */
export default function MLPanel() {
  const { activeResult } = usePortfolioStore();
  const details = activeResult?.mlDetails;
  if (!activeResult || !details) return null;

  const stocks = [...details.stocks].sort(
    (a, b) => (activeResult.weights[b.ticker] ?? 0) - (activeResult.weights[a.ticker] ?? 0),
  );
  const attention = Object.entries(details.importances.random_forest)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 4);

  return (
    <section aria-labelledby="ml-heading" className="mb-6 flex flex-col gap-5">
      <h2 id="ml-heading" className="text-heading text-primary">
        What the model predicted
      </h2>

      <Verdict details={details} />

      <div className="flex flex-col gap-2">
        <h3 className="flex items-center gap-2 text-body font-semibold text-primary">
          Forecast for each stock
          <InfoTip label="How is the forecast used?">
            The model forecasts each stock's change over the next {details.horizon_days} trading
            days, scaled here to a year. It is then mixed with the past-average estimate, and the
            mixed figure is what the optimizer used. The calculation is worked through below.
          </InfoTip>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-body">
            <caption className="sr-only">
              Model forecast, past average and the mixed return used, per stock
            </caption>
            <thead>
              <tr className="border-b border-border text-left text-small text-secondary">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Stock
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Model, per year
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Past average, per year
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Mixed, used
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Your money
                </th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((s) => (
                <tr key={s.ticker} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 pr-4 text-left font-mono font-medium text-primary">
                    {s.ticker}
                  </th>
                  <td className="py-2 pr-4 text-right font-mono text-primary">
                    {signedPct(s.ml_annual_return, 1)}
                  </td>
                  <td className="py-2 pr-4 text-right font-mono text-primary">
                    {signedPct(s.historical_annual_return, 1)}
                  </td>
                  <td className="py-2 pr-4 text-right font-mono text-primary">
                    {signedPct(s.blended_annual_return, 1)}
                  </td>
                  <td className="py-2 text-right font-mono text-primary">
                    {pct(activeResult.weights[s.ticker] ?? 0, 1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="flex items-center gap-2 text-body font-semibold text-primary">
          Report card on months it had not seen
          <InfoTip label="How to read the report card">
            Beat the guess: how much closer to reality than always guessing an average month; below
            0% is worse. Right direction: how often the forecast pointed up or down correctly, which
            the plain guess also scores well on because most months are up. Stock ranking: whether
            it ordered your stocks best to worst correctly, from -1 to +1, where 0 is chance.
          </InfoTip>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-body">
            <caption className="sr-only">Out-of-sample accuracy of each predictor</caption>
            <thead>
              <tr className="border-b border-border text-left text-small text-secondary">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Predictor
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Beat the guess
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Right direction
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Stock ranking
                </th>
              </tr>
            </thead>
            <tbody>
              {SCORE_ROWS.map(({ key, label }) => (
                <tr key={key} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 pr-4 text-left font-medium text-secondary">
                    {label}
                  </th>
                  <ScoreCells score={details.validation.scores[key]} isBaseline={key === 'naive'} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="max-w-3xl text-small text-secondary">
          Neighbouring months overlap, so treat these scores as a guide, not proof. Strategies that
          look good here can still fail on new data.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-body font-semibold text-primary">What the forest leaned on most</h3>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {attention.map(([name, share]) => (
            <li key={name} className="flex max-w-xl items-baseline justify-between gap-4 text-body">
              <span className="text-secondary">{featureLabel(name)}</span>
              <span className="font-mono text-primary">{pct(share, 1)}</span>
            </li>
          ))}
        </ul>
        <p className="max-w-3xl text-small text-secondary">
          Shares of the forest's decisions, out of 100% across all eight clues. A spread-out list
          means no single clue is doing the work.
        </p>
      </div>
    </section>
  );
}

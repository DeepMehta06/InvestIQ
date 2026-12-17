/**
 * Plain-language findings computed from results. Every sentence is derived
 * from the numbers passed in; nothing is asserted that the data does not show.
 */
import { pct, ratio, readableDate, STRATEGY_LABEL } from '../utils/format';
import { skillVerdict } from '../utils/ml';
import type { BacktestResponseData, PortfolioResult } from '../types';

export interface Finding {
  /** Evidence type, shown beside the finding */
  evidence: 'in_sample' | 'out_of_sample' | 'forecast' | 'caveat';
  text: string;
}

/** Findings from a walk-forward backtest. */
export function backtestFindings(data: BacktestResponseData): Finding[] {
  const done = data.strategies.filter((s) => s.summary);
  if (!done.length) return [{ evidence: 'caveat', text: 'Every strategy failed in every window, so there is nothing to compare.' }];
  const by = (k: string) => done.find((s) => s.strategy === k)?.summary;
  const ranked = [...done].sort((a, b) => b.summary!.sharpe - a.summary!.sharpe);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  const out: Finding[] = [];
  out.push({
    evidence: 'out_of_sample',
    text: `Over ${data.n_windows} unseen holding periods from ${readableDate(data.first_test_date)} to ${readableDate(data.last_test_date)}, ${STRATEGY_LABEL[best.strategy]} had the highest Sharpe ratio (${ratio(best.summary!.sharpe)}) and ${STRATEGY_LABEL[worst.strategy]} the lowest (${ratio(worst.summary!.sharpe)}).`,
  });
  const eq = by('equal_weight');
  if (eq) {
    const beat = done.filter((s) => s.strategy !== 'equal_weight' && s.summary!.sharpe > eq.sharpe).map((s) => STRATEGY_LABEL[s.strategy]);
    const lost = done.filter((s) => s.strategy !== 'equal_weight' && s.summary!.sharpe <= eq.sharpe).map((s) => STRATEGY_LABEL[s.strategy]);
    if (beat.length) out.push({ evidence: 'out_of_sample', text: `Beat the equal-weight baseline (Sharpe ${ratio(eq.sharpe)}): ${beat.join(', ')}.` });
    if (lost.length) out.push({ evidence: 'out_of_sample', text: `Did not beat equal weight: ${lost.join(', ')}. Optimizing on noisy estimates can lose to a naive split.` });
  }
  const ml = by('ml_blend');
  const shrink = by('shrinkage');
  if (ml && shrink) {
    out.push({
      evidence: 'out_of_sample',
      text: ml.sharpe > shrink.sharpe
        ? `The blended ML strategy outperformed its own base estimator, shrinkage (Sharpe ${ratio(ml.sharpe)} against ${ratio(shrink.sharpe)}).`
        : `The blended ML strategy did not outperform its base estimator, shrinkage (Sharpe ${ratio(ml.sharpe)} against ${ratio(shrink.sharpe)}).`,
    });
  }
  const shallowest = [...done].sort((a, b) => b.summary!.max_drawdown - a.summary!.max_drawdown)[0];
  out.push({ evidence: 'out_of_sample', text: `Shallowest worst fall: ${STRATEGY_LABEL[shallowest.strategy]} at ${pct(shallowest.summary!.max_drawdown, 1)}.` });
  const turnovers = done.filter((s) => s.summary!.avg_turnover !== null && s.strategy !== 'equal_weight');
  if (turnovers.length) {
    const hi = [...turnovers].sort((a, b) => b.summary!.avg_turnover! - a.summary!.avg_turnover!)[0];
    out.push({ evidence: 'caveat', text: `No transaction costs are charged. ${STRATEGY_LABEL[hi.strategy]} traded the most, about ${pct(hi.summary!.avg_turnover!, 0)} of the portfolio per rebalance, so costs would hurt it most.` });
  }
  const failed = done.filter((s) => s.summary!.failed_windows > 0);
  if (failed.length) out.push({ evidence: 'caveat', text: `Some windows could not be optimized and were skipped: ${failed.map((s) => `${STRATEGY_LABEL[s.strategy]} (${s.summary!.failed_windows})`).join(', ')}.` });
  out.push({ evidence: 'caveat', text: `${data.n_windows} windows is a small sample and no significance test is applied; treat differences in Sharpe below a few tenths as noise.` });
  return out;
}

/** Findings from a single optimization. */
export function optimizationFindings(r: PortfolioResult): Finding[] {
  const out: Finding[] = [];
  const held = Object.values(r.weights).filter((w) => w >= 0.005).length;
  const top = Object.entries(r.weights).sort(([, a], [, b]) => b - a)[0];
  out.push({
    evidence: 'in_sample',
    text: `The optimizer held ${held} of ${r.details.assets.length} assets; the largest position is ${top[0]} at ${pct(top[1], 1)}.`,
  });
  out.push({
    evidence: 'in_sample',
    text: `Fitted on this history, the portfolio expects ${pct(r.metrics.expected_return, 1)} a year at ${pct(r.metrics.volatility, 1)} volatility, a Sharpe ratio of ${ratio(r.metrics.sharpe_ratio)} against a ${pct(r.details.risk_free_rate, 1)} risk-free rate.`,
  });
  out.push({
    evidence: 'in_sample',
    text: `Its worst fall over the period was ${pct(r.metrics.max_drawdown, 1)}; on 1 day in 20 it lost more than ${pct(-r.metrics.var_95, 2)}.`,
  });
  if (r.mlDetails) {
    const verdict = skillVerdict(r.mlDetails.validation.scores.ensemble.r2_vs_naive);
    out.push({
      evidence: 'out_of_sample',
      text:
        verdict === 'better'
          ? 'On months it had not seen, the ML ensemble beat the naive average-month guess.'
          : verdict === 'same'
            ? 'On months it had not seen, the ML ensemble did about as well as the naive average-month guess, so it added little.'
            : 'On months it had not seen, the ML ensemble did worse than the naive average-month guess.',
    });
    out.push({ evidence: 'forecast', text: `Expected returns are ${pct(1 - r.mlDetails.blend_weight, 0)} shrinkage estimate and ${pct(r.mlDetails.blend_weight, 0)} model forecast for the next ${r.mlDetails.horizon_days} trading days, annualised.` });
  }
  out.push({ evidence: 'caveat', text: 'These are in-sample figures and say nothing on their own about future performance. A walk-forward backtest is the out-of-sample check.' });
  return out;
}

import { pct, signedPct } from './format';

/** Plain-language names for the clues the model studies, keyed by backend feature name. */
export const FEATURE_LABELS: Record<string, string> = {
  ret_5d: "Last week's move",
  ret_21d: "Last month's move",
  ret_63d: "Last 3 months' move",
  ret_126d: "Last 6 months' move",
  vol_21d: 'Bumpiness over the last month',
  vol_63d: 'Bumpiness over the last 3 months',
  ma_ratio: 'Price trend: 20-day vs 60-day average',
  drawdown: 'Distance below the 1-year high',
};

/** Number of numbered steps the ML strategy adds to the calculation walkthrough. */
export const ML_STEP_COUNT = 4;

/** Returns the readable name of a clue, falling back to the raw backend name. */
export function featureLabel(name: string): string {
  return FEATURE_LABELS[name] ?? name;
}

/** Formats one clue value for display: moves and trends are signed, bumpiness and distance are not. */
export function formatFeature(name: string, value: number): string {
  if (name.startsWith('ret_') || name === 'ma_ratio') return signedPct(value);
  return pct(value);
}

/** Models whose accuracy differences are smaller than this share of error count as a tie. */
export const SKILL_TIE_BAND = 0.005;

export type SkillVerdict = 'better' | 'same' | 'worse';

/** Classifies the out-of-sample score against the naive "average month" guess. */
export function skillVerdict(r2VsNaive: number | null): SkillVerdict {
  if (r2VsNaive === null || Math.abs(r2VsNaive) <= SKILL_TIE_BAND) return 'same';
  return r2VsNaive > 0 ? 'better' : 'worse';
}

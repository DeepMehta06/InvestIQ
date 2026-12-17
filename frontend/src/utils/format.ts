/** Formats a decimal as a percentage string, e.g. 0.1345 -> "13.45%". */
export function pct(value: number, digits = 2): string {
  return `${(value * 100).toFixed(digits)}%`;
}

/** Formats a decimal as a signed percentage, e.g. 0.1345 -> "+13.45%". */
export function signedPct(value: number, digits = 2): string {
  const text = pct(value, digits);
  return value > 0 ? `+${text}` : text;
}

/** Formats an ISO date (YYYY-MM-DD) as a readable date, e.g. "12 Mar 2022". */
export function readableDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Formats a whole number with thousands separators, e.g. 9350 -> "9,350". */
export function count(value: number): string {
  return value.toLocaleString('en-US');
}

/** Percentage formatted for LaTeX, escaping the percent sign. */
export function texPct(value: number, digits = 2): string {
  return `${(value * 100).toFixed(digits)}\\%`;
}

/** Ratio with fixed decimals, e.g. 1.234 -> "1.23". */
export function ratio(value: number, digits = 2): string {
  return value.toFixed(digits);
}

/** Short month-year label for chart axes, e.g. "Mar 22". */
export function monthYear(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  return date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
}

/** Relative day label for lists, e.g. "Today", "3 days ago", or a date. */
export function relativeDay(iso: string): string {
  const then = new Date(iso);
  const days = Math.floor((Date.now() - then.getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Herfindahl concentration and its effective number of holdings. */
export function concentration(weights: Record<string, number>): {
  hhi: number;
  effective: number;
  largest: number;
  held: number;
} {
  const values = Object.values(weights).filter((w) => w > 0.0005);
  const hhi = values.reduce((s, w) => s + w * w, 0);
  return {
    hhi,
    effective: hhi > 0 ? 1 / hhi : 0,
    largest: values.length ? Math.max(...values) : 0,
    held: values.length,
  };
}

/** Plain-language names for methods, estimators and backtest strategies. */
export const STRATEGY_LABEL: Record<string, string> = {
  historical: 'Historical',
  ml: 'ML-Enhanced',
  bl: 'Black-Litterman',
  sample: 'Historical (sample mean)',
  ewma: 'Historical (EWMA)',
  shrinkage: 'Historical (shrinkage)',
  equal_weight: 'Equal weight',
  ml_blend: 'ML blended',
  ml_raw: 'ML raw forecast',
};

export const OBJECTIVE_LABEL: Record<string, string> = {
  max_sharpe: 'Maximum Sharpe',
  min_variance: 'Minimum variance',
  target_return: 'Target return',
};

export const ESTIMATOR_LABEL: Record<string, string> = {
  sample: 'Sample mean',
  ewma: 'EWMA',
  shrinkage: 'Shrinkage',
};

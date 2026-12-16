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

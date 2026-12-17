/**
 * Client-side exports: CSV of allocations and backtests, JSON of the exact
 * request and result. Files are generated in the browser; nothing is uploaded.
 */
import type { BacktestResponseData, OptimizeRequest, OptimizeResponseData } from '../types';

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

/** A filesystem-safe slug for export names. */
export function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'investiq';
}

/** Allocation table with each asset's weight, expected return and volatility. */
export function exportAllocationCsv(name: string, data: OptimizeResponseData): void {
  const rows: unknown[][] = [['ticker', 'weight', 'expected_return_annual', 'volatility_annual']];
  for (const a of [...data.details.assets].sort((x, y) => y.weight - x.weight)) {
    rows.push([a.ticker, a.weight.toFixed(6), a.expected_return.toFixed(6), a.volatility.toFixed(6)]);
  }
  download(`${slug(name)}-allocation.csv`, toCsv(rows), 'text/csv;charset=utf-8');
}

/** Per-strategy summary plus every holding period of a walk-forward backtest. */
export function exportBacktestCsv(name: string, data: BacktestResponseData): void {
  const rows: unknown[][] = [
    ['section', 'strategy', 'period_start', 'period_end', 'return', 'turnover', 'annual_return', 'annual_volatility', 'sharpe', 'max_drawdown'],
  ];
  for (const s of data.strategies) {
    if (!s.summary) continue;
    rows.push(['summary', s.strategy, data.first_test_date, data.last_test_date, s.summary.total_return, s.summary.avg_turnover ?? '', s.summary.annual_return, s.summary.annual_volatility, s.summary.sharpe, s.summary.max_drawdown]);
  }
  for (const s of data.strategies) {
    for (const p of s.periods ?? []) {
      rows.push(['period', s.strategy, p.start, p.end, p.return, p.turnover ?? '', '', '', '', '']);
    }
  }
  download(`${slug(name)}-backtest.csv`, toCsv(rows), 'text/csv;charset=utf-8');
}

/** The exact configuration and full result, for reproducibility. */
export function exportJson(
  name: string,
  kind: 'optimization' | 'backtest',
  request: OptimizeRequest | unknown,
  result: OptimizeResponseData | BacktestResponseData,
): void {
  const payload = {
    generator: 'InvestIQ',
    exported_at: new Date().toISOString(),
    kind,
    name,
    request,
    result,
  };
  download(`${slug(name)}-${kind}.json`, JSON.stringify(payload, null, 2), 'application/json');
}

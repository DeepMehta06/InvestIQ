import { useCallback, useRef } from 'react';
import { apiService } from '../services/apiService';
import { usePortfolioStore } from '../store/usePortfolioStore';
import { useBacktestStore } from '../store/useBacktestStore';
import type { BacktestRequest } from '../types';

/** Problem with the backtest settings, or null. */
export function backtestProblem(assets: string[], start: string, end: string, trainDays: number, testDays: number): string | null {
  if (assets.length < 2) return 'Choose at least two assets in Optimize first.';
  const days = ((new Date(end).getTime() - new Date(start).getTime()) / 86400000) * (252 / 365.25);
  if (!(days > 0)) return 'The end date must be after the start date.';
  if (days < trainDays + testDays) {
    return `The window holds about ${Math.floor(days)} trading days but one training plus one holding period needs ${trainDays + testDays}. Widen the dates or shorten the windows.`;
  }
  return null;
}

/** Runs a walk-forward backtest with the current assets and dates. */
export function useBacktest() {
  const abortRef = useRef<AbortController | null>(null);
  const run = useCallback(async () => {
    const p = usePortfolioStore.getState();
    const b = useBacktestStore.getState();
    const problem = backtestProblem(p.selectedAssets, p.startDate, p.endDate, b.trainDays, b.testDays);
    if (problem) return b.set({ status: 'error', error: problem });
    const request: BacktestRequest = {
      assets: p.selectedAssets,
      start_date: p.startDate,
      end_date: p.endDate,
      objective: b.objective,
      risk_free_rate: p.riskFreeRate,
      train_days: b.trainDays,
      test_days: b.testDays,
      include_ml: b.includeMl,
    };
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    b.set({ status: 'loading', error: null });
    try {
      const result = await apiService.backtest(request, controller.signal);
      useBacktestStore.getState().set({ status: 'success', result, request, analysisId: null });
    } catch (err) {
      if (controller.signal.aborted) return;
      useBacktestStore.getState().set({ status: 'error', error: err instanceof Error ? err.message : 'Backtest failed.' });
    }
  }, []);
  const cancel = useCallback(() => {
    abortRef.current?.abort();
    const b = useBacktestStore.getState();
    b.set({ status: b.result ? 'success' : 'idle' });
  }, []);
  return { run, cancel };
}

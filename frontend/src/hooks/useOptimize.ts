import { useCallback, useRef } from 'react';
import { toPortfolioResult, usePortfolioStore } from '../store/usePortfolioStore';
import { apiService } from '../services/apiService';
import type { OptimizeRequest } from '../types';

/** Validation message for the current configuration, or null when it can run. */
export function configProblem(state: {
  selectedAssets: string[];
  startDate: string;
  endDate: string;
  method: string;
  objective: string;
  targetReturn: number | null;
}): string | null {
  if (state.selectedAssets.length < 2) return 'Choose at least two assets.';
  if (!state.startDate || !state.endDate) return 'Choose a start and an end date.';
  const start = new Date(state.startDate).getTime();
  const end = new Date(state.endDate).getTime();
  if (!(end > start)) return 'The end date must be after the start date.';
  if (end > Date.now()) return 'The end date cannot be in the future.';
  const years = (end - start) / (365.25 * 86400000);
  if (years < 1) return 'Use at least one year of history.';
  if (state.method === 'ml' && years < 3) return 'The ML strategy needs at least three years of history.';
  if (state.method === 'bl') return 'Black-Litterman is planned and not available yet.';
  if (state.objective === 'target_return' && state.targetReturn === null)
    return 'Enter a yearly target return.';
  return null;
}

/** Runs an optimization with the current configuration and stores the result. */
export function useOptimize() {
  const abortRef = useRef<AbortController | null>(null);

  const runOptimization = useCallback(async () => {
    const s = usePortfolioStore.getState();
    const problem = configProblem(s);
    if (problem) {
      s.setErrorMessage(problem);
      s.setLoadingState('error');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    s.setLoadingState('loading');
    s.setErrorMessage(null);

    const payload: OptimizeRequest = {
      assets: s.selectedAssets,
      start_date: s.startDate,
      end_date: s.endDate,
      method: s.method,
      objective: s.objective,
      risk_free_rate: s.riskFreeRate,
      target_return: s.objective === 'target_return' ? s.targetReturn : null,
      bl_views: null,
      ...(s.method === 'historical' ? { return_estimator: s.returnEstimator } : {}),
      ...(s.method === 'ml' ? { ml_blend: s.mlBlend } : {}),
    };

    try {
      const data = await apiService.optimize(payload, controller.signal);
      usePortfolioStore.getState().setResult(toPortfolioResult(payload, data));
      usePortfolioStore.getState().setLoadingState('success');
    } catch (err) {
      if (controller.signal.aborted) return;
      usePortfolioStore.getState().setErrorMessage(err instanceof Error ? err.message : 'Request failed.');
      usePortfolioStore.getState().setLoadingState('error');
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    usePortfolioStore.getState().setLoadingState(
      usePortfolioStore.getState().activeResult ? 'success' : 'idle',
    );
  }, []);

  return { runOptimization, cancel };
}

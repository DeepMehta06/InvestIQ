import { create } from 'zustand';
import type { BacktestRequest, BacktestResponseData, LoadingState } from '../types';

interface BacktestState {
  trainDays: number;
  testDays: number;
  objective: 'max_sharpe' | 'min_variance';
  includeMl: boolean;
  request: BacktestRequest | null;
  result: BacktestResponseData | null;
  analysisId: string | null;
  status: LoadingState;
  error: string | null;
  set: (patch: Partial<Omit<BacktestState, 'set'>>) => void;
}

/** Backtest settings and the latest result, kept while the user moves between pages. */
export const useBacktestStore = create<BacktestState>((set) => ({
  trainDays: 504,
  testDays: 63,
  objective: 'max_sharpe',
  includeMl: false,
  request: null,
  result: null,
  analysisId: null,
  status: 'idle',
  error: null,
  set: (patch) => set(patch),
}));

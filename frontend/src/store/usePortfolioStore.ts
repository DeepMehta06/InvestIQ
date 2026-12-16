import { create } from 'zustand';
import type {
  OptimizationMethod,
  OptimizationObjective,
  BLView,
  PortfolioResult,
  LoadingState,
  SearchResult,
} from '../types';

interface PortfolioState {
  // ─── Config ────────────────────────────────────────────────────────────────
  selectedAssets: string[];
  customAssets: SearchResult[];
  startDate: string;
  endDate: string;
  method: OptimizationMethod;
  objective: OptimizationObjective;
  targetReturn: number | null;
  blViews: BLView[];
  mlBlend: number;

  // ─── Config setters ────────────────────────────────────────────────────────
  toggleAsset: (ticker: string) => void;
  addCustomAsset: (asset: SearchResult) => void;
  removeCustomAsset: (symbol: string) => void;
  setStartDate: (date: string) => void;
  setEndDate: (date: string) => void;
  setMethod: (method: OptimizationMethod) => void;
  setObjective: (objective: OptimizationObjective) => void;
  setTargetReturn: (value: number | null) => void;
  setBLViews: (views: BLView[]) => void;
  setMlBlend: (blend: number) => void;

  // ─── Results — one slot per method ────────────────────────────────────────
  results: Partial<Record<OptimizationMethod, PortfolioResult>>;
  activeResult: PortfolioResult | null;
  setResult: (method: OptimizationMethod, result: PortfolioResult) => void;
  setActiveResult: (result: PortfolioResult | null) => void;

  // ─── Loading / error ───────────────────────────────────────────────────────
  loadingState: LoadingState;
  errorMessage: string | null;
  setLoadingState: (state: LoadingState) => void;
  setErrorMessage: (msg: string | null) => void;
}

export const usePortfolioStore = create<PortfolioState>((set) => ({
  selectedAssets: ['AAPL', 'MSFT', 'NVDA', 'JPM', 'KO'],
  customAssets: [],
  startDate: '2021-01-01',
  endDate: '2025-01-01',
  method: 'historical',
  objective: 'max_sharpe',
  targetReturn: null,
  blViews: [],
  mlBlend: 0.5,

  toggleAsset: (ticker) =>
    set((state) => ({
      selectedAssets: state.selectedAssets.includes(ticker)
        ? state.selectedAssets.filter((t) => t !== ticker)
        : [...state.selectedAssets, ticker],
    })),
  addCustomAsset: (asset) =>
    set((state) => ({
      customAssets: state.customAssets.some((a) => a.symbol === asset.symbol)
        ? state.customAssets
        : [...state.customAssets, asset],
      selectedAssets: state.selectedAssets.includes(asset.symbol)
        ? state.selectedAssets
        : [...state.selectedAssets, asset.symbol],
    })),
  removeCustomAsset: (symbol) =>
    set((state) => ({
      customAssets: state.customAssets.filter((a) => a.symbol !== symbol),
      selectedAssets: state.selectedAssets.filter((t) => t !== symbol),
    })),
  setStartDate: (startDate) => set({ startDate }),
  setEndDate: (endDate) => set({ endDate }),
  setMethod: (method) => set({ method }),
  setObjective: (objective) => set({ objective }),
  setTargetReturn: (targetReturn) => set({ targetReturn }),
  setBLViews: (blViews) => set({ blViews }),
  setMlBlend: (mlBlend) => set({ mlBlend }),

  results: {},
  activeResult: null,
  setResult: (method, result) =>
    set((state) => ({
      results: { ...state.results, [method]: result },
      activeResult: result,
    })),
  setActiveResult: (activeResult) => set({ activeResult }),

  loadingState: 'idle',
  errorMessage: null,
  setLoadingState: (loadingState) => set({ loadingState }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
}));

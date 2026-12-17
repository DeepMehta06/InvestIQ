import { create } from 'zustand';
import type {
  BLView,
  LoadingState,
  OptimizationMethod,
  OptimizationObjective,
  OptimizeRequest,
  OptimizeResponseData,
  PortfolioResult,
  ReturnEstimator,
  SearchResult,
} from '../types';

interface PortfolioState {
  selectedAssets: string[];
  customAssets: SearchResult[];
  startDate: string;
  endDate: string;
  method: OptimizationMethod;
  objective: OptimizationObjective;
  returnEstimator: ReturnEstimator;
  riskFreeRate: number;
  targetReturn: number | null;
  blViews: BLView[];
  mlBlend: number;

  toggleAsset: (ticker: string) => void;
  addCustomAsset: (asset: SearchResult) => void;
  removeCustomAsset: (symbol: string) => void;
  setStartDate: (date: string) => void;
  setEndDate: (date: string) => void;
  setMethod: (method: OptimizationMethod) => void;
  setObjective: (objective: OptimizationObjective) => void;
  setReturnEstimator: (estimator: ReturnEstimator) => void;
  setRiskFreeRate: (rate: number) => void;
  setTargetReturn: (value: number | null) => void;
  setBLViews: (views: BLView[]) => void;
  setMlBlend: (blend: number) => void;
  applyRequest: (request: OptimizeRequest) => void;

  /** Latest result per method, so Historical and ML can be compared side by side. */
  results: Partial<Record<OptimizationMethod, PortfolioResult>>;
  activeResult: PortfolioResult | null;
  /** Id of the saved analysis the active result came from or was saved as. */
  activeAnalysisId: string | null;
  setResult: (result: PortfolioResult) => void;
  setActiveResult: (result: PortfolioResult | null) => void;
  setActiveAnalysisId: (id: string | null) => void;

  loadingState: LoadingState;
  errorMessage: string | null;
  setLoadingState: (state: LoadingState) => void;
  setErrorMessage: (msg: string | null) => void;
}

const DEFAULT_UNIVERSE = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'META', 'JPM', 'GS', 'BAC', 'JNJ', 'PFE', 'UNH', 'KO', 'PG', 'XOM', 'CVX'];

/** Builds the frontend result object from a request and the backend payload. */
export function toPortfolioResult(
  request: OptimizeRequest,
  data: OptimizeResponseData,
  receivedAt = new Date().toISOString(),
): PortfolioResult {
  return {
    request,
    data,
    receivedAt,
    method: data.method,
    objective: data.objective,
    returnEstimator: data.return_estimator,
    shrinkageIntensity: data.shrinkage_intensity,
    weights: data.weights,
    metrics: data.metrics,
    frontier: data.frontier,
    details: data.details,
    mlDetails: data.ml_details,
  };
}

export const usePortfolioStore = create<PortfolioState>((set) => ({
  selectedAssets: ['AAPL', 'MSFT', 'NVDA', 'JPM', 'KO'],
  customAssets: [],
  startDate: '2021-01-01',
  endDate: '2025-01-01',
  method: 'historical',
  objective: 'max_sharpe',
  returnEstimator: 'sample',
  riskFreeRate: 0.05,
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
      customAssets:
        state.customAssets.some((a) => a.symbol === asset.symbol) ||
        DEFAULT_UNIVERSE.includes(asset.symbol)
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
  setReturnEstimator: (returnEstimator) => set({ returnEstimator }),
  setRiskFreeRate: (riskFreeRate) => set({ riskFreeRate }),
  setTargetReturn: (targetReturn) => set({ targetReturn }),
  setBLViews: (blViews) => set({ blViews }),
  setMlBlend: (mlBlend) => set({ mlBlend }),
  applyRequest: (request) =>
    set((state) => ({
      selectedAssets: [...request.assets],
      customAssets: [
        ...state.customAssets,
        ...request.assets
          .filter((t) => !DEFAULT_UNIVERSE.includes(t) && !state.customAssets.some((a) => a.symbol === t))
          .map((t) => ({ symbol: t, name: t, exchange: '', type: 'SAVED' })),
      ],
      startDate: request.start_date,
      endDate: request.end_date,
      method: request.method,
      objective: request.objective,
      returnEstimator: request.return_estimator ?? 'sample',
      riskFreeRate: request.risk_free_rate,
      targetReturn: request.target_return,
      mlBlend: request.ml_blend ?? state.mlBlend,
    })),

  results: {},
  activeResult: null,
  activeAnalysisId: null,
  setResult: (result) =>
    set((state) => ({
      results: { ...state.results, [result.method]: result },
      activeResult: result,
      activeAnalysisId: null,
    })),
  setActiveResult: (activeResult) => set({ activeResult }),
  setActiveAnalysisId: (activeAnalysisId) => set({ activeAnalysisId }),

  loadingState: 'idle',
  errorMessage: null,
  setLoadingState: (loadingState) => set({ loadingState }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
}));

import { usePortfolioStore } from '../store/usePortfolioStore';
import { apiService } from '../services/apiService';
import type { OptimizeRequest } from '../types';

export function useOptimize() {
  const {
    selectedAssets,
    startDate,
    endDate,
    method,
    objective,
    targetReturn,
    blViews,
    mlBlend,
    setResult,
    setActiveResult,
    setLoadingState,
    setErrorMessage,
  } = usePortfolioStore();

  const runOptimization = async () => {
    if (selectedAssets.length < 2) return;

    setLoadingState('loading');
    setErrorMessage(null);

    const payload: OptimizeRequest = {
      assets: selectedAssets,
      start_date: startDate,
      end_date: endDate,
      method,
      objective,
      risk_free_rate: 0.05,
      target_return: objective === 'target_return' ? targetReturn : null,
      bl_views: method === 'bl' ? blViews : null,
      ...(method === 'ml' ? { ml_blend: mlBlend } : {}),
    };

    try {
      const response = await apiService.optimize(payload);

      if (!response.success || !response.data) {
        throw new Error(response.error ?? 'Unknown error from backend');
      }

      const result = {
        method,
        objective: response.data.objective,
        returnEstimator: response.data.return_estimator,
        shrinkageIntensity: response.data.shrinkage_intensity,
        weights: response.data.weights,
        metrics: response.data.metrics,
        frontier: response.data.frontier,
        details: response.data.details,
        mlDetails: response.data.ml_details,
      };

      setResult(method, result);
      setActiveResult(result);
      setLoadingState('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Request failed';
      setErrorMessage(message);
      setLoadingState('error');
    }
  };

  return { runOptimization };
}

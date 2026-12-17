import { useCallback, useEffect, useState } from 'react';
import { apiService } from '../services/apiService';
import { toPortfolioResult, usePortfolioStore } from '../store/usePortfolioStore';
import type { AnalysisDetail, AnalysisKind, AnalysisListing, OptimizeRequest, OptimizeResponseData } from '../types';

/** Lists the user's saved analyses with loading and error state. */
export function useAnalysisList(kind?: AnalysisKind) {
  const [items, setItems] = useState<AnalysisListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      setItems(await apiService.listAnalyses(kind));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load saved analyses.');
    }
  }, [kind]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, error, reload, setItems };
}

/** Puts a saved optimization back into the workspace as the active result. */
export function activateSavedOptimization(detail: AnalysisDetail): void {
  const request = detail.request as OptimizeRequest;
  const result = toPortfolioResult(request, detail.result as OptimizeResponseData, detail.created_at);
  const store = usePortfolioStore.getState();
  store.applyRequest(request);
  store.setResult(result);
  store.setActiveAnalysisId(detail.id);
  store.setLoadingState('success');
}

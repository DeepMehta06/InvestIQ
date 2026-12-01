import { useEffect, useState } from 'react';
import { apiService } from '../services/apiService';
import type { SearchResult } from '../types';

const DEBOUNCE_MS = 250;

/** Lifecycle of a ticker lookup. */
export type SearchStatus = 'idle' | 'loading' | 'success' | 'error';

/**
 * Debounced ticker lookup against the backend search endpoint.
 * Cancels the in-flight request whenever the query changes.
 *
 * @param query - Raw text typed by the user.
 * @returns The current results, status, and a user-readable error message.
 */
export function useTickerSearch(query: string) {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setStatus('idle');
      setError(null);
      return;
    }

    setStatus('loading');
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiService.search(trimmed, controller.signal);
        if (!response.success || !response.data) {
          throw new Error(response.error ?? 'Search failed.');
        }
        setResults(response.data);
        setError(null);
        setStatus('success');
      } catch (err) {
        if (controller.signal.aborted) return;
        setResults([]);
        setError(
          err instanceof TypeError
            ? 'Cannot reach the backend. Start it and try again.'
            : err instanceof Error
              ? err.message
              : 'Search failed.',
        );
        setStatus('error');
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return { results, status, error };
}

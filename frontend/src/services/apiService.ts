/**
 * The only module that talks to the backend. Sends the session cookie with
 * every request and the CSRF token on unsafe methods, normalises the
 * success/data/error envelope and turns network failures into readable errors.
 */
import type {
  AnalysisDetail,
  AnalysisKind,
  AnalysisListing,
  ApiResponse,
  AuthPayload,
  BacktestRequest,
  BacktestResponseData,
  HealthData,
  HistoryItem,
  OptimizeRequest,
  OptimizeResponseData,
  SearchResult,
} from '../types';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let csrfToken: string | null = null;

/** Store the CSRF token handed out by the auth endpoints. */
export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

/** A failed API call with its HTTP status (0 when the server was unreachable). */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Send without the session cookie, e.g. public previews that must not enter run history */
  anonymous?: boolean;
}

function messageFromValidation(detail: unknown): string | null {
  if (!Array.isArray(detail) || detail.length === 0) return null;
  const first = detail[0] as { msg?: unknown; loc?: unknown };
  const field = Array.isArray(first.loc) ? String(first.loc[first.loc.length - 1]) : '';
  const msg = typeof first.msg === 'string' ? first.msg.replace(/^Value error, /, '') : null;
  if (!msg) return null;
  return field && !['body', 'query'].includes(field) ? `${field.replace(/_/g, ' ')}: ${msg}` : msg;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (UNSAFE.has(method) && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onAbort);
  const timer = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 120_000);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      credentials: options.anonymous ? 'omit' : 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch (err) {
    if (options.signal?.aborted) throw err;
    if (controller.signal.aborted) {
      throw new ApiError('The server took too long to answer. Try a shorter date range.', 0);
    }
    throw new ApiError(
      'Cannot reach the InvestIQ server. Check that the backend is running and try again.',
      0,
    );
  } finally {
    window.clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const envelope = payload as Partial<ApiResponse<T>> & { detail?: unknown };
  if (!response.ok || envelope?.success === false) {
    const message =
      (typeof envelope?.error === 'string' && envelope.error) ||
      messageFromValidation(envelope?.detail) ||
      `Request failed (${response.status} ${response.statusText}).`;
    throw new ApiError(message, response.status);
  }
  return envelope.data as T;
}

export const apiService = {
  health: () => request<HealthData>('/health', { timeoutMs: 8000 }),

  search: (query: string, signal?: AbortSignal) =>
    request<SearchResult[]>(`/search?q=${encodeURIComponent(query)}`, { signal, timeoutMs: 15000 }),

  optimize: (payload: OptimizeRequest, signal?: AbortSignal) =>
    request<OptimizeResponseData>('/optimize', { method: 'POST', body: payload, signal }),

  previewOptimize: (payload: OptimizeRequest, signal?: AbortSignal) =>
    request<OptimizeResponseData>('/optimize', { method: 'POST', body: payload, signal, anonymous: true, timeoutMs: 60000 }),

  backtest: (payload: BacktestRequest, signal?: AbortSignal) =>
    request<BacktestResponseData>('/backtest', {
      method: 'POST',
      body: payload,
      signal,
      timeoutMs: payload.include_ml ? 900_000 : 240_000,
    }),

  me: () => request<AuthPayload>('/auth/me', { timeoutMs: 10000 }),
  register: (body: { email: string; name: string; password: string }) =>
    request<AuthPayload>('/auth/register', { method: 'POST', body }),
  login: (body: { email: string; password: string }) =>
    request<AuthPayload>('/auth/login', { method: 'POST', body }),
  logout: () => request<null>('/auth/logout', { method: 'POST' }),
  updateProfile: (body: { name: string }) =>
    request<AuthPayload>('/auth/me', { method: 'PATCH', body }),
  changePassword: (body: { current_password: string; new_password: string }) =>
    request<null>('/auth/password/change', { method: 'POST', body }),
  forgotPassword: (body: { email: string }) =>
    request<{ message: string }>('/auth/password/forgot', { method: 'POST', body }),
  resetPassword: (body: { token: string; password: string }) =>
    request<null>('/auth/password/reset', { method: 'POST', body }),
  deleteAccount: (body: { password: string }) =>
    request<null>('/auth/me', { method: 'DELETE', body }),

  listAnalyses: (kind?: AnalysisKind) =>
    request<AnalysisListing[]>(`/analyses${kind ? `?kind=${kind}` : ''}`),
  getAnalysis: (id: string) => request<AnalysisDetail>(`/analyses/${encodeURIComponent(id)}`),
  saveAnalysis: (body: {
    kind: AnalysisKind;
    name: string;
    notes?: string;
    request: unknown;
    result: unknown;
  }) => request<AnalysisListing>('/analyses', { method: 'POST', body }),
  updateAnalysis: (id: string, body: { name?: string; notes?: string }) =>
    request<AnalysisListing>(`/analyses/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  deleteAnalysis: (id: string) =>
    request<{ id: string }>(`/analyses/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  history: (limit = 50) =>
    request<{ total: number; items: HistoryItem[] }>(`/history?limit=${limit}`),
  clearHistory: () => request<null>('/history', { method: 'DELETE' }),
};

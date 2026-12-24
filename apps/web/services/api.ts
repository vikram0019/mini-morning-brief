import type { Brief, Instrument } from '@/types/api';

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const TIMEOUT_MS = 70_000; // free hosting can take about a minute to wake up

export class ApiError extends Error {}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(body?.message ?? `The server returned an error (${response.status}).`);
  }
  return body as T;
}

export const api = {
  brief: (date?: string) => request<Brief>(date ? `/brief?date=${encodeURIComponent(date)}` : '/brief'),
  tradingDates: () => request<{ dates: string[] }>('/brief/dates'),
  instruments: () => request<{ instruments: Instrument[] }>('/instruments'),
  watchlist: () => request<{ items: Instrument[] }>('/watchlist'),
  addToWatchlist: (symbol: string) =>
    request('/watchlist', { method: 'POST', body: JSON.stringify({ symbol }) }),
  removeFromWatchlist: (symbol: string) =>
    request(`/watchlist/${encodeURIComponent(symbol)}`, { method: 'DELETE' }),
};

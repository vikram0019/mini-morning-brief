'use client';

import { Check, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { ErrorState, Loading } from '@/components/ui/states';
import { useResource } from '@/hooks/use-resource';
import { api } from '@/services/api';
import type { Instrument } from '@/types/api';

type Notice = { tone: 'success' | 'error'; text: string };

async function loadStocks() {
  const [{ instruments }, { items }] = await Promise.all([api.instruments(), api.watchlist()]);
  return { instruments, watched: new Set(items.map((item) => item.symbol)) };
}

export default function WatchlistPage() {
  const stocks = useResource(useCallback(loadStocks, []));
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function toggle({ symbol }: Instrument, watched: boolean) {
    setPending(symbol);
    setNotice(null);
    try {
      await (watched ? api.removeFromWatchlist(symbol) : api.addToWatchlist(symbol));
      setNotice({ tone: 'success', text: `${symbol} ${watched ? 'removed from' : 'added to'} your watchlist.` });
    } catch (error) {
      setNotice({ tone: 'error', text: (error as Error).message });
    } finally {
      setPending(null);
      stocks.reload(); // always re-read, so the list matches the server even after an error
    }
  }

  // Keep the list on screen while it refreshes; show the spinner only on first load.
  if (!stocks.data) {
    return stocks.error ? (
      <ErrorState message={stocks.error} onRetry={stocks.reload} />
    ) : (
      <Loading label="Loading stocks…" />
    );
  }

  const { instruments, watched } = stocks.data;
  const term = query.trim().toLowerCase();
  const matches = instruments.filter((i) => `${i.symbol} ${i.name}`.toLowerCase().includes(term));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Watchlist</h1>
        <p className="text-sm text-slate-600">
          Watching {watched.size} of {instruments.length} stocks
        </p>
      </div>

      <label className="relative block">
        <span className="sr-only">Search by symbol or company name</span>
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by symbol or company name"
          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-base sm:text-sm"
        />
      </label>

      <p
        aria-live="polite"
        className={`min-h-5 text-sm ${notice?.tone === 'error' ? 'text-red-700' : 'text-emerald-700'}`}
      >
        {notice?.text}
      </p>

      {matches.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-600">
          {instruments.length === 0 ? 'No stocks have been imported yet.' : 'No stocks match your search.'}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {matches.map((instrument) => {
            const isWatched = watched.has(instrument.symbol);
            return (
              <li key={instrument.symbol} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-medium">{instrument.name}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    <span className="font-mono">{instrument.symbol}</span>
                    <span>{instrument.sector}</span>
                    {isWatched && (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <Check className="size-3" aria-hidden /> Watching
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending !== null}
                  onClick={() => toggle(instrument, isWatched)}
                  aria-label={`${isWatched ? 'Remove' : 'Add'} ${instrument.symbol}`}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                    isWatched
                      ? 'border border-slate-300 text-slate-700 hover:bg-slate-100'
                      : 'bg-slate-900 text-white hover:bg-slate-700'
                  }`}
                >
                  {isWatched ? <Trash2 className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                  {isWatched ? 'Remove' : 'Add'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

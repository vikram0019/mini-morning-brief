'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { StockCard } from '@/components/stock-card';
import { Summary } from '@/components/summary';
import { ErrorState, Loading } from '@/components/ui/states';
import { useResource } from '@/hooks/use-resource';
import { formatDate } from '@/lib/format';
import { api } from '@/services/api';

export default function BriefPage() {
  const [date, setDate] = useState<string>(); // undefined means "latest"
  const brief = useResource(useCallback(() => api.brief(date), [date]));
  const dates = useResource(api.tradingDates);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Morning brief</h1>
          {brief.data && (
            <p className="text-sm text-slate-600">
              Data date: <time dateTime={brief.data.date}>{formatDate(brief.data.date)}</time>
              {brief.data.date !== brief.data.dataAsOf && ` (latest available: ${formatDate(brief.data.dataAsOf)})`}
            </p>
          )}
        </div>
        {dates.data && (
          <label className="text-sm text-slate-600">
            <span className="mr-2">Brief for</span>
            <select
              value={date ?? dates.data.dates[0] ?? ''}
              onChange={(event) => setDate(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
            >
              {dates.data.dates.map((value) => (
                <option key={value} value={value}>
                  {formatDate(value)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {brief.loading ? (
        <Loading label="Preparing your brief…" />
      ) : brief.error || !brief.data ? (
        <ErrorState message={brief.error ?? 'No brief available.'} onRetry={brief.reload} />
      ) : brief.data.stocks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-medium">Your watchlist is empty</p>
          <p className="mt-1 text-sm text-slate-600">Add stocks to see their daily brief.</p>
          <Link href="/watchlist" className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
            Add stocks
          </Link>
        </div>
      ) : (
        <>
          <Summary stocks={brief.data.stocks} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {brief.data.stocks.map((stock) => (
              <StockCard key={stock.symbol} stock={stock} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

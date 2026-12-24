import { TrendingDown, TrendingUp } from 'lucide-react';
import { FlagBadge } from '@/components/flag-badge';
import { LEVELS, highestLevel } from '@/lib/flags';
import { formatPercent, formatPrice, formatRatio } from '@/lib/format';
import type { BriefStock } from '@/types/api';

function ChangeValue({ value }: { value: number | null }) {
  const tone = !value ? 'text-slate-600' : value > 0 ? 'text-emerald-700' : 'text-rose-700';
  const Icon = !value ? null : value > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-semibold tabular-nums ${tone}`}>
      {Icon && <Icon className="size-4" aria-hidden />}
      <span className="sr-only">Day change </span>
      {formatPercent(value)}
    </span>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="truncate text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}

export function StockCard({ stock }: { stock: BriefStock }) {
  return (
    <article
      aria-labelledby={`card-${stock.symbol}`}
      className={`flex flex-col gap-4 rounded-xl border border-l-4 border-slate-200 bg-white p-5 shadow-sm ${LEVELS[highestLevel(stock.flags)].accent}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`card-${stock.symbol}`} className="font-semibold leading-tight">{stock.name}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            <span className="font-mono">{stock.symbol}</span> · {stock.sector}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-semibold tabular-nums">
            <span className="sr-only">Close </span>
            {formatPrice(stock.close)}
          </p>
          <ChangeValue value={stock.dayChangePercent} />
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        {stock.status !== 'AVAILABLE' ? (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{stock.message}</span>
        ) : stock.flags.length === 0 ? (
          <FlagBadge />
        ) : (
          stock.flags.map((flag) => <FlagBadge key={flag.type} flag={flag} />)
        )}
      </div>

      <dl className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-3">
        <Fact label="Volume ratio" value={formatRatio(stock.volumeRatio)} />
        <Fact label="Prev. 20-day high" value={formatPrice(stock.high20Day)} />
        <Fact label="Prev. 20-day low" value={formatPrice(stock.low20Day)} />
      </dl>

      <p className="mt-auto text-sm text-slate-600">{stock.sentence}</p>
    </article>
  );
}

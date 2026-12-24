import { LEVELS } from '@/lib/flags';
import type { BriefStock, FlagLevel } from '@/types/api';

function Tile({ label, value, children }: { label: string; value: number; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {children}
        {label}
      </dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function Summary({ stocks }: { stocks: BriefStock[] }) {
  const flags = stocks.flatMap((stock) => stock.flags);
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tile label="Watched stocks" value={stocks.length} />
      {(['CRITICAL', 'CAUTION', 'INFO'] as FlagLevel[]).map((level) => {
        const { label, icon: Icon, badge } = LEVELS[level];
        return (
          <Tile key={level} label={`${label} flags`} value={flags.filter((f) => f.level === level).length}>
            <span className={`rounded p-0.5 ${badge}`}>
              <Icon className="size-3.5" aria-hidden />
            </span>
          </Tile>
        );
      })}
    </dl>
  );
}

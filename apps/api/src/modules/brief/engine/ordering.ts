import { highestSeverity } from './flag-engine';
import { StockFacts } from './types';

export type Sortable = Pick<StockFacts, 'flags' | 'dayChangePercent'> & { symbol: string };

/** Severity first, then the larger absolute move, then symbol. Unknown moves sort last. */
export function compareBriefCards(a: Sortable, b: Sortable): number {
  return (
    highestSeverity(b.flags) - highestSeverity(a.flags) ||
    compareMoveDescending(a, b) ||
    a.symbol.localeCompare(b.symbol, 'en')
  );
}

function compareMoveDescending(a: Sortable, b: Sortable): number {
  if (a.dayChangePercent && b.dayChangePercent) {
    return b.dayChangePercent.abs().comparedTo(a.dayChangePercent.abs());
  }
  return Number(!a.dayChangePercent) - Number(!b.dayChangePercent);
}

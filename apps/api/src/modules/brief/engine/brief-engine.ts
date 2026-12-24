import { Decimal } from 'decimal.js';
import { evaluateFlags } from './flag-engine';
import { PriceBar, StockFacts } from './types';

export const LOOKBACK_SESSIONS = 20;
/** The previous 20 sessions plus the brief date itself. */
export const REQUIRED_SESSIONS = LOOKBACK_SESSIONS + 1;

/**
 * Computes one stock's facts for one date from that stock's own trading sessions.
 * `history` may be in any order and may include later dates; those are ignored.
 */
export function computeStockFacts(history: PriceBar[], briefDate: string): StockFacts {
  const sessions = history
    .filter((bar) => bar.date <= briefDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const current = sessions.at(-1);
  if (!current || current.date !== briefDate) {
    return emptyFacts('NO_DATA_ON_DATE', null, null);
  }

  const previous = sessions.at(-2);
  const dayChangePercent = previous ? percentChange(previous.close, current.close) : null;

  if (sessions.length < REQUIRED_SESSIONS) {
    return emptyFacts('NOT_ENOUGH_HISTORY', current.close, dayChangePercent);
  }

  const prior = sessions.slice(-REQUIRED_SESSIONS, -1); // excludes the brief date
  const priorCloses = prior.map((bar) => bar.close);
  const priorVolumeTotal = prior.reduce((total, bar) => total.plus(bar.volume), new Decimal(0));
  const high20Day = Decimal.max(...priorCloses);
  const low20Day = Decimal.min(...priorCloses);

  return {
    status: 'AVAILABLE',
    close: current.close,
    dayChangePercent,
    volumeRatio: priorVolumeTotal.gt(0) ? current.volume.times(prior.length).div(priorVolumeTotal) : null,
    high20Day,
    low20Day,
    flags: evaluateFlags({
      close: current.close,
      previousClose: previous!.close,
      volume: current.volume,
      priorVolumeTotal,
      priorSessions: prior.length,
      priorHighClose: high20Day,
      priorLowClose: low20Day,
    }),
  };
}

export function percentChange(previous: Decimal, current: Decimal): Decimal {
  return current.minus(previous).times(100).div(previous);
}

/** Result for a stock whose 20-day facts cannot be computed. Never carries flags. */
function emptyFacts(
  status: 'NOT_ENOUGH_HISTORY' | 'NO_DATA_ON_DATE',
  close: Decimal | null,
  dayChangePercent: Decimal | null,
): StockFacts {
  return { status, close, dayChangePercent, volumeRatio: null, high20Day: null, low20Day: null, flags: [] };
}

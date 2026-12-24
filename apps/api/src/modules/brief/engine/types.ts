import { Decimal } from 'decimal.js';

/** One trading session for one stock. */
export interface PriceBar {
  date: string; // YYYY-MM-DD, so string order is date order
  close: Decimal;
  volume: Decimal;
}

export type FlagType = 'LARGE_MOVE' | 'NOTABLE_MOVE' | 'VOLUME_SPIKE' | 'NEW_20_DAY_HIGH' | 'NEW_20_DAY_LOW';
export type FlagLevel = 'CRITICAL' | 'CAUTION' | 'INFO';

export interface Flag {
  type: FlagType;
  level: FlagLevel;
}

export type BriefStatus = 'AVAILABLE' | 'NOT_ENOUGH_HISTORY' | 'NO_DATA_ON_DATE';

/** Exact (unrounded) values. Rounding happens only when the response is presented. */
export interface StockFacts {
  status: BriefStatus;
  close: Decimal | null;
  dayChangePercent: Decimal | null;
  volumeRatio: Decimal | null;
  high20Day: Decimal | null;
  low20Day: Decimal | null;
  flags: Flag[];
}

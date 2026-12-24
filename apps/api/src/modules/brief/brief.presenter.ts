import { Decimal } from 'decimal.js';
import { buildSentence } from './engine/sentence';
import { BriefStatus, Flag, StockFacts } from './engine/types';

export interface BriefStock {
  symbol: string;
  name: string;
  sector: string;
  status: BriefStatus;
  message: string | null;
  close: number | null;
  dayChangePercent: number | null;
  volumeRatio: number | null;
  high20Day: number | null;
  low20Day: number | null;
  flags: Flag[];
  sentence: string;
}

const MESSAGES: Record<BriefStatus, string | null> = {
  AVAILABLE: null,
  NOT_ENOUGH_HISTORY: 'Not enough history',
  NO_DATA_ON_DATE: 'No trading data on this date',
};

/** The only place values are rounded (2 decimals, half-up), after all comparisons are done. */
export function presentStock(
  instrument: { symbol: string; name: string; sector: string },
  facts: StockFacts,
): BriefStock {
  const { symbol, name, sector } = instrument;
  return {
    symbol,
    name,
    sector,
    status: facts.status,
    message: MESSAGES[facts.status],
    close: round(facts.close),
    dayChangePercent: round(facts.dayChangePercent),
    volumeRatio: round(facts.volumeRatio),
    high20Day: round(facts.high20Day),
    low20Day: round(facts.low20Day),
    flags: facts.flags,
    sentence: buildSentence(symbol, facts),
  };
}

function round(value: Decimal | null): number | null {
  return value ? value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber() : null;
}

// Mirrors the API responses (see apps/api/src/modules).
export type FlagLevel = 'CRITICAL' | 'CAUTION' | 'INFO';
export type FlagType = 'LARGE_MOVE' | 'NOTABLE_MOVE' | 'VOLUME_SPIKE' | 'NEW_20_DAY_HIGH' | 'NEW_20_DAY_LOW';

export interface Flag {
  type: FlagType;
  level: FlagLevel;
}

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
}

export interface BriefStock extends Instrument {
  status: 'AVAILABLE' | 'NOT_ENOUGH_HISTORY' | 'NO_DATA_ON_DATE';
  message: string | null;
  close: number | null;
  dayChangePercent: number | null;
  volumeRatio: number | null;
  high20Day: number | null;
  low20Day: number | null;
  flags: Flag[];
  sentence: string;
}

export interface Brief {
  date: string;
  dataAsOf: string;
  stocks: BriefStock[];
}

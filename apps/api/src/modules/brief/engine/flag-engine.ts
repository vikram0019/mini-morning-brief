import { Decimal } from 'decimal.js';
import { Flag, FlagLevel } from './types';

export const LARGE_MOVE_PERCENT = 5;
export const NOTABLE_MOVE_PERCENT = 2;
export const VOLUME_SPIKE_RATIO = 2;

export interface FlagInput {
  close: Decimal;
  previousClose: Decimal;
  volume: Decimal;
  /** Sum (not average) of the previous sessions' volumes, so no division is needed. */
  priorVolumeTotal: Decimal;
  priorSessions: number;
  priorHighClose: Decimal;
  priorLowClose: Decimal;
}

/**
 * Every threshold is tested by cross-multiplication instead of division, so a move of
 * exactly 2% or 5%, or a ratio of exactly 2.0, is never lost to rounding.
 */
export function evaluateFlags(input: FlagInput): Flag[] {
  const flags: Flag[] = [];

  // |close - previous| / previous * 100 >= T   <=>   |close - previous| * 100 >= T * previous
  const scaledMove = input.close.minus(input.previousClose).abs().times(100);
  if (scaledMove.gte(input.previousClose.times(LARGE_MOVE_PERCENT))) {
    flags.push({ type: 'LARGE_MOVE', level: 'CRITICAL' });
  } else if (scaledMove.gte(input.previousClose.times(NOTABLE_MOVE_PERCENT))) {
    flags.push({ type: 'NOTABLE_MOVE', level: 'CAUTION' });
  }

  // volume / (total / sessions) >= R   <=>   volume * sessions >= R * total
  if (
    input.priorVolumeTotal.gt(0) &&
    input.volume.times(input.priorSessions).gte(input.priorVolumeTotal.times(VOLUME_SPIKE_RATIO))
  ) {
    flags.push({ type: 'VOLUME_SPIKE', level: 'CAUTION' });
  }

  if (input.close.gt(input.priorHighClose)) {
    flags.push({ type: 'NEW_20_DAY_HIGH', level: 'INFO' });
  }
  if (input.close.lt(input.priorLowClose)) {
    flags.push({ type: 'NEW_20_DAY_LOW', level: 'INFO' });
  }

  return flags;
}

export const SEVERITY_RANK: Record<FlagLevel, number> = { CRITICAL: 3, CAUTION: 2, INFO: 1 };

/** 0 means "no flags". */
export function highestSeverity(flags: Flag[]): number {
  return Math.max(0, ...flags.map((flag) => SEVERITY_RANK[flag.level]));
}

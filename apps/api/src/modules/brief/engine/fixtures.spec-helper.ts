import { Decimal } from 'decimal.js';
import { PriceBar } from './types';

export function bar(date: string, close: number | string, volume = 1000): PriceBar {
  return { date, close: new Decimal(close), volume: new Decimal(volume) };
}

/** Consecutive calendar dates starting 2026-01-01; the engine only cares about their order. */
export function day(index: number): string {
  return new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10);
}

/** `count` flat sessions followed by one brief-date session. */
export function historyEndingWith(
  current: { close: number | string; volume?: number },
  { count = 20, close = 100, volume = 1000 } = {},
): { history: PriceBar[]; date: string } {
  const history = Array.from({ length: count }, (_, i) => bar(day(i), close, volume));
  history.push(bar(day(count), current.close, current.volume ?? volume));
  return { history, date: day(count) };
}

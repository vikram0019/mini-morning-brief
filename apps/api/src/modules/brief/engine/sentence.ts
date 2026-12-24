import { Decimal } from 'decimal.js';
import { StockFacts } from './types';

const rupees = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Deterministic templates: a sentence states only values the engine calculated. */
export function buildSentence(symbol: string, facts: StockFacts): string {
  if (!facts.close) {
    return `${symbol} has no trading data on this date.`;
  }

  const closed = `${symbol} closed at ₹${rupees.format(facts.close.toNumber())}`;
  const movement = describeMovement(facts.dayChangePercent);
  const lead = movement ? `${closed}, ${movement}` : closed;

  if (facts.status === 'NOT_ENOUGH_HISTORY') {
    return `${lead}. Not enough history for 20-day comparisons.`;
  }
  if (!facts.volumeRatio) {
    return `${lead}.`;
  }
  return `${lead}, on ${facts.volumeRatio.toFixed(2)} times its 20-day average volume.`;
}

function describeMovement(change: Decimal | null): string | null {
  if (!change) return null;
  if (change.isZero()) return 'unchanged from the previous close';

  const direction = change.gt(0) ? 'up' : 'down';
  const size = change.abs().toFixed(2);
  return size === '0.00' ? `${direction} less than 0.01%` : `${direction} ${size}%`;
}

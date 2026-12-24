import { Decimal } from 'decimal.js';
import { buildSentence } from './sentence';
import { StockFacts } from './types';

function facts(overrides: Partial<StockFacts>): StockFacts {
  return {
    status: 'AVAILABLE',
    close: new Decimal('1412.71'),
    dayChangePercent: new Decimal('3.2'),
    volumeRatio: new Decimal('2.6'),
    high20Day: new Decimal(1400),
    low20Day: new Decimal(1300),
    flags: [],
    ...overrides,
  };
}

describe('sentence', () => {
  it('describes a rise', () => {
    expect(buildSentence('ALPHAENG', facts({}))).toBe(
      'ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.60 times its 20-day average volume.',
    );
  });

  it('describes a fall', () => {
    expect(buildSentence('X', facts({ dayChangePercent: new Decimal('-1.5') }))).toContain('down 1.50%');
  });

  it('describes no movement', () => {
    expect(buildSentence('X', facts({ dayChangePercent: new Decimal(0) }))).toContain(
      'unchanged from the previous close',
    );
  });

  it('never says "up 0.00%" for a tiny rise', () => {
    expect(buildSentence('X', facts({ dayChangePercent: new Decimal('0.001') }))).toContain('up less than 0.01%');
  });

  it('states that history is insufficient instead of a ratio', () => {
    const sentence = buildSentence('X', facts({ status: 'NOT_ENOUGH_HISTORY', volumeRatio: null }));
    expect(sentence).toBe('X closed at ₹1,412.71, up 3.20%. Not enough history for 20-day comparisons.');
  });

  it('states that there is no data', () => {
    expect(buildSentence('X', facts({ status: 'NO_DATA_ON_DATE', close: null }))).toBe(
      'X has no trading data on this date.',
    );
  });

  it('never contains advice or predictions', () => {
    expect(buildSentence('X', facts({}))).not.toMatch(/\b(buy|sell|hold|target|expect|will|should)\b/i);
  });
});

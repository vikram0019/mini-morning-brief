import { computeStockFacts } from './brief-engine';
import { bar, day, historyEndingWith } from './fixtures.spec-helper';
import { PriceBar, StockFacts } from './types';

const flagTypes = (facts: StockFacts) => facts.flags.map((flag) => flag.type);

function factsFor(close: number | string, volume?: number): StockFacts {
  const { history, date } = historyEndingWith({ close, volume });
  return computeStockFacts(history, date);
}

/** 20 sessions whose closes are 101..120 and volumes 100..2000, then the brief date. */
function rampHistory(currentClose: number, currentVolume = 1050): PriceBar[] {
  const prior = Array.from({ length: 20 }, (_, i) => bar(day(i), 101 + i, 100 * (i + 1)));
  return [...prior, bar(day(20), currentClose, currentVolume)];
}

describe('facts', () => {
  it('reports the close on the brief date', () => {
    expect(factsFor('103.45').close?.toString()).toBe('103.45');
  });

  it.each([
    ['positive', '103.2', '3.2'],
    ['negative', '96.8', '-3.2'],
    ['zero', '100', '0'],
  ])('computes a %s day change', (_label, close, expected) => {
    expect(factsFor(close).dayChangePercent?.toString()).toBe(expected);
  });

  it('divides volume by the average of the previous 20 sessions, excluding today', () => {
    // average of 100..2000 step 100 = 1050
    const facts = computeStockFacts(rampHistory(121, 2625), day(20));
    expect(facts.volumeRatio?.toString()).toBe('2.5');
  });

  it('takes the 20-day high and low from previous closes only', () => {
    const facts = computeStockFacts(rampHistory(500), day(20));
    expect(facts.high20Day?.toString()).toBe('120');
    expect(facts.low20Day?.toString()).toBe('101');
  });

  it('looks back exactly 20 sessions, ignoring older ones', () => {
    const history = [bar(day(0), 999, 9_000_000), ...rampHistory(121).map((b, i) => ({ ...b, date: day(i + 1) }))];
    const facts = computeStockFacts(history, day(21));
    expect(facts.high20Day?.toString()).toBe('120');
    expect(facts.volumeRatio?.toString()).toBe('1');
  });

  it('sorts by date and ignores sessions after the brief date', () => {
    const shuffled = [bar(day(30), 10_000, 9_000_000), ...rampHistory(121).reverse()];
    const facts = computeStockFacts(shuffled, day(20));
    expect(facts.close?.toString()).toBe('121');
    expect(facts.dayChangePercent?.toFixed(4)).toBe('0.8333'); // 120 -> 121
    expect(facts.high20Day?.toString()).toBe('120');
  });

  it('uses the stock’s own previous session across a gap in dates', () => {
    const history = [...historyEndingWith({ close: 100 }, { count: 20 }).history, bar(day(40), 110)];
    const facts = computeStockFacts(history, day(40));
    expect(facts.status).toBe('AVAILABLE');
    expect(facts.dayChangePercent?.toString()).toBe('10');
  });
});

describe('flags', () => {
  it.each([
    ['105', 'LARGE_MOVE', 'CRITICAL'],
    ['95', 'LARGE_MOVE', 'CRITICAL'],
    ['104.99', 'NOTABLE_MOVE', 'CAUTION'],
    ['102', 'NOTABLE_MOVE', 'CAUTION'],
    ['98', 'NOTABLE_MOVE', 'CAUTION'],
  ])('a close of %s after 100 raises %s', (close, type, level) => {
    const moves = factsFor(close).flags.filter((flag) => flag.type.endsWith('_MOVE'));
    expect(moves).toEqual([{ type, level }]);
  });

  it.each(['101.99', '98.01', '100'])('a close of %s after 100 raises no move flag', (close) => {
    expect(flagTypes(factsFor(close)).filter((type) => type.endsWith('_MOVE'))).toEqual([]);
  });

  it('keeps exact thresholds that binary floating point gets wrong', () => {
    // 67 -> 70.35 is exactly +5%, but plain numbers give 4.99999999999999.
    expect(((70.35 - 67) / 67) * 100).toBeLessThan(5);
    const { history, date } = historyEndingWith({ close: '70.35' }, { close: 67 });
    expect(flagTypes(computeStockFacts(history, date))).toContain('LARGE_MOVE');
  });

  it('raises a volume spike at exactly 2.0 times and not just below', () => {
    expect(flagTypes(factsFor(100, 2000))).toEqual(['VOLUME_SPIKE']);
    expect(flagTypes(factsFor(100, 1999))).toEqual([]);
  });

  it('raises a new high or low only when strictly beyond the previous closes', () => {
    expect(flagTypes(computeStockFacts(rampHistory(120.01), day(20)))).toContain('NEW_20_DAY_HIGH');
    expect(flagTypes(computeStockFacts(rampHistory(120), day(20)))).not.toContain('NEW_20_DAY_HIGH');
    expect(flagTypes(computeStockFacts(rampHistory(100.99), day(20)))).toContain('NEW_20_DAY_LOW');
    expect(flagTypes(computeStockFacts(rampHistory(101), day(20)))).not.toContain('NEW_20_DAY_LOW');
  });

  it('can raise several flags at once', () => {
    expect(flagTypes(factsFor(110, 3000))).toEqual(['LARGE_MOVE', 'VOLUME_SPIKE', 'NEW_20_DAY_HIGH']);
  });
});

describe('history requirements', () => {
  it('is available with exactly 21 sessions', () => {
    const { history, date } = historyEndingWith({ close: 110 }, { count: 20 });
    expect(history).toHaveLength(21);
    expect(computeStockFacts(history, date).status).toBe('AVAILABLE');
  });

  it('returns no flags and no 20-day facts with only 20 sessions', () => {
    const { history, date } = historyEndingWith({ close: 150, volume: 9000 }, { count: 19 });
    const facts = computeStockFacts(history, date);
    expect(facts).toMatchObject({
      status: 'NOT_ENOUGH_HISTORY',
      flags: [],
      volumeRatio: null,
      high20Day: null,
      low20Day: null,
    });
    expect(facts.close?.toString()).toBe('150');
  });

  it('has no day change for a first-ever session', () => {
    expect(computeStockFacts([bar(day(0), 10)], day(0)).dayChangePercent).toBeNull();
  });

  it('reports missing data when the stock did not trade on the brief date', () => {
    const { history } = historyEndingWith({ close: 100 });
    expect(computeStockFacts(history, day(25))).toMatchObject({
      status: 'NO_DATA_ON_DATE',
      close: null,
      flags: [],
    });
    expect(computeStockFacts([], day(25)).status).toBe('NO_DATA_ON_DATE');
  });
});

import { Decimal } from 'decimal.js';
import { Sortable, compareBriefCards } from './ordering';
import { Flag } from './types';

const critical: Flag = { type: 'LARGE_MOVE', level: 'CRITICAL' };
const caution: Flag = { type: 'VOLUME_SPIKE', level: 'CAUTION' };
const info: Flag = { type: 'NEW_20_DAY_HIGH', level: 'INFO' };

function card(symbol: string, change: number | null, ...flags: Flag[]): Sortable {
  return { symbol, flags, dayChangePercent: change === null ? null : new Decimal(change) };
}

const order = (cards: Sortable[]) => [...cards].sort(compareBriefCards).map((c) => c.symbol);

describe('card ordering', () => {
  it('orders by highest severity before size of move', () => {
    const cards = [card('NONE', 1.9), card('INFO', 1, info), card('CRIT', 5, critical), card('CAUT', 0.1, info, caution)];
    expect(order(cards)).toEqual(['CRIT', 'CAUT', 'INFO', 'NONE']);
  });

  it('orders equal severity by absolute day change, so falls count', () => {
    const cards = [card('UP', 2.5, caution), card('DOWN', -4, caution), card('FLAT', 0, caution)];
    expect(order(cards)).toEqual(['DOWN', 'UP', 'FLAT']);
  });

  it('breaks ties by symbol regardless of input order', () => {
    const cards = [card('BBB', -3, caution), card('AAA', 3, caution)];
    expect(order(cards)).toEqual(['AAA', 'BBB']);
    expect(order([...cards].reverse())).toEqual(['AAA', 'BBB']);
  });

  it('places unknown moves after known ones at the same severity', () => {
    expect(order([card('AAA', null), card('ZZZ', 0)])).toEqual(['ZZZ', 'AAA']);
  });
});

import { formatAmount } from './format-amount';

// A trivial stand-in for i18next's TFunction, same convention as
// reminder-plan.test.ts — this unit only needs to prove which key it picks
// and how it formats the number; the actual translated text is covered by
// locales.test.ts.
const t = ((key: string) => key) as unknown as (key: string) => string;

describe('formatAmount', () => {
  it('formats grams with the common.grams key', () => {
    expect(formatAmount({ key: 'k', name: 'Flour', unit: 'g', amount: 350 }, t as never)).toBe('350 common.grams');
  });

  it('formats a whole piece count without a decimal', () => {
    expect(formatAmount({ key: 'k', name: 'Egg', unit: 'piece', amount: 2 }, t as never)).toBe('2 shoppingList.pieceUnitShort');
  });

  it('formats a half piece count with one decimal', () => {
    expect(formatAmount({ key: 'k', name: 'Egg', unit: 'piece', amount: 2.5 }, t as never)).toBe('2.5 shoppingList.pieceUnitShort');
  });

  it('formats a quarter piece count with two decimals', () => {
    expect(formatAmount({ key: 'k', name: 'Egg', unit: 'piece', amount: 2.25 }, t as never)).toBe('2.25 shoppingList.pieceUnitShort');
  });

  it('does not reintroduce a trailing zero (amount is already rounded to 2dp upstream)', () => {
    expect(formatAmount({ key: 'k', name: 'Egg', unit: 'piece', amount: 2 }, t as never)).not.toContain('2.0');
  });
});

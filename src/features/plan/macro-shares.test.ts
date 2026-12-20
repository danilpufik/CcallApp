import { macroKcalShares } from './macro-shares';

describe('macroKcalShares', () => {
  it('sums to 1 for a normal plan', () => {
    const shares = macroKcalShares(162, 287, 67);
    expect(shares.protein + shares.carbs + shares.fat).toBeCloseTo(1);
  });

  it('weighs fat higher per gram than protein/carbs (9 vs 4 kcal/g)', () => {
    const shares = macroKcalShares(50, 50, 50);
    expect(shares.fat).toBeGreaterThan(shares.protein);
    expect(shares.protein).toBeCloseTo(shares.carbs);
  });

  it('falls back to equal thirds when all grams are zero', () => {
    const shares = macroKcalShares(0, 0, 0);
    expect(shares).toEqual({ protein: 1 / 3, carbs: 1 / 3, fat: 1 / 3 });
  });

  it('treats NaN grams as 0 instead of propagating NaN', () => {
    const shares = macroKcalShares(NaN, 100, 50);
    expect(shares.protein).toBe(0);
    expect(Number.isFinite(shares.carbs)).toBe(true);
    expect(Number.isFinite(shares.fat)).toBe(true);
  });

  it('handles a single zero segment without breaking the others', () => {
    const shares = macroKcalShares(0, 100, 50);
    expect(shares.protein).toBe(0);
    expect(shares.carbs + shares.fat).toBeCloseTo(1);
  });

  it('treats negative grams as 0', () => {
    const shares = macroKcalShares(-10, 100, 50);
    expect(shares.protein).toBe(0);
  });
});

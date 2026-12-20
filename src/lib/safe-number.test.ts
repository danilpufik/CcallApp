import { safeNumber } from './safe-number';

describe('safeNumber', () => {
  it('returns the value unchanged when it is already finite', () => {
    expect(safeNumber(42)).toBe(42);
    expect(safeNumber(-3.5)).toBe(-3.5);
    expect(safeNumber(0)).toBe(0);
  });

  it('falls back to 0 by default for NaN', () => {
    expect(safeNumber(NaN)).toBe(0);
  });

  it('falls back to 0 by default for +/-Infinity', () => {
    expect(safeNumber(Infinity)).toBe(0);
    expect(safeNumber(-Infinity)).toBe(0);
  });

  it('uses a custom fallback when given one', () => {
    expect(safeNumber(NaN, 1)).toBe(1);
    expect(safeNumber(Infinity, -1)).toBe(-1);
  });
});

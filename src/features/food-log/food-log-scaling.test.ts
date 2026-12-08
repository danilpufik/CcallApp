import { parsePortions, scaleFoodLogMacros } from './food-log-scaling';

describe('parsePortions', () => {
  it('parses a plain integer', () => {
    expect(parsePortions('2')).toBe(2);
  });

  it('accepts a comma or dot decimal separator', () => {
    expect(parsePortions('1,5')).toBe(1.5);
    expect(parsePortions('1.5')).toBe(1.5);
  });

  it('is null for an empty string', () => {
    expect(parsePortions('')).toBeNull();
  });

  it('is null for zero', () => {
    expect(parsePortions('0')).toBeNull();
  });

  it('is null for a negative value', () => {
    expect(parsePortions('-1')).toBeNull();
  });

  it('is null for garbage input', () => {
    expect(parsePortions('abc')).toBeNull();
  });
});

describe('scaleFoodLogMacros', () => {
  const original = { calories: 100, protein: 10, carbs: 20, fat: 5 };

  it('doubling the portions doubles every macro', () => {
    expect(scaleFoodLogMacros(original, 2)).toEqual({ calories: 200, protein: 20, carbs: 40, fat: 10 });
  });

  it('portions of 1 leaves the entry unchanged', () => {
    expect(scaleFoodLogMacros(original, 1)).toEqual(original);
  });

  it('rounds protein/carbs/fat to 1 decimal', () => {
    const result = scaleFoodLogMacros({ calories: 100, protein: 10, carbs: 20, fat: 5 }, 1 / 3);
    expect(result.protein).toBe(3.3);
    expect(result.carbs).toBe(6.7);
    expect(result.fat).toBe(1.7);
  });

  it('rounds calories to the nearest whole number', () => {
    const result = scaleFoodLogMacros(original, 1 / 3);
    expect(result.calories).toBe(33);
    expect(Number.isInteger(result.calories)).toBe(true);
  });
});

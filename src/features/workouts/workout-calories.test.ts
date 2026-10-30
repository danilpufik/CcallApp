import { estimateCalories, isValidCalories, isValidDuration } from './workout-calories';

describe('estimateCalories', () => {
  it('matches the hand-computed example: 70kg, MET 9.0 (running), 30 min -> 280 kcal', () => {
    // (9 - 1) * 70 * 0.5 = 8 * 70 * 0.5 = 280
    expect(estimateCalories({ met: 9.0, weightKg: 70, durationMin: 30 })).toBe(280);
  });

  it('matches a second hand-computed example: 60kg, MET 3.5 (walking), 45 min', () => {
    // (3.5 - 1) * 60 * 0.75 = 2.5 * 60 * 0.75 = 112.5 -> round -> 113
    expect(estimateCalories({ met: 3.5, weightKg: 60, durationMin: 45 })).toBe(113);
  });

  it('returns 0 for 0 minutes', () => {
    expect(estimateCalories({ met: 9.0, weightKg: 70, durationMin: 0 })).toBe(0);
  });

  it('never goes negative for a MET at or below 1', () => {
    expect(estimateCalories({ met: 1, weightKg: 70, durationMin: 30 })).toBe(0);
    expect(estimateCalories({ met: 0.5, weightKg: 70, durationMin: 30 })).toBe(0);
  });

  it('returns 0 for non-finite inputs rather than NaN', () => {
    expect(estimateCalories({ met: NaN, weightKg: 70, durationMin: 30 })).toBe(0);
    expect(estimateCalories({ met: 9, weightKg: Infinity, durationMin: 30 })).toBe(0);
  });

  it('rounds once at the end (fractional intermediate result)', () => {
    // (5 - 1) * 65.5 * (20/60) = 4 * 65.5 * 0.33333... = 87.333... -> 87
    expect(estimateCalories({ met: 5, weightKg: 65.5, durationMin: 20 })).toBe(87);
  });
});

describe('isValidDuration', () => {
  it('accepts the lower bound (1)', () => expect(isValidDuration(1)).toBe(true));
  it('accepts the upper bound (1440)', () => expect(isValidDuration(1440)).toBe(true));
  it('rejects 0', () => expect(isValidDuration(0)).toBe(false));
  it('rejects 1441', () => expect(isValidDuration(1441)).toBe(false));
  it('rejects a non-integer', () => expect(isValidDuration(30.5)).toBe(false));
});

describe('isValidCalories', () => {
  it('accepts 0', () => expect(isValidCalories(0)).toBe(true));
  it('accepts the upper bound (10000)', () => expect(isValidCalories(10000)).toBe(true));
  it('rejects a negative value', () => expect(isValidCalories(-1)).toBe(false));
  it('rejects above the upper bound', () => expect(isValidCalories(10001)).toBe(false));
  it('rejects a non-integer', () => expect(isValidCalories(100.5)).toBe(false));
});

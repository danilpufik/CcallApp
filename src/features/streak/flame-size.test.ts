import { FLAME_MAX_SIZE, FLAME_MIN_SIZE, flameScaleForStreak, flameSizeForStreak } from './flame-size';

describe('flameSizeForStreak', () => {
  it('is the smallest size on day 1 and for an empty streak', () => {
    expect(flameSizeForStreak(1)).toBe(FLAME_MIN_SIZE);
    expect(flameSizeForStreak(0)).toBe(FLAME_MIN_SIZE);
  });

  it('reaches the maximum size on day 7', () => {
    expect(flameSizeForStreak(7)).toBe(FLAME_MAX_SIZE);
  });

  it('stays at the maximum for the rest of the streak', () => {
    expect(flameSizeForStreak(8)).toBe(FLAME_MAX_SIZE);
    expect(flameSizeForStreak(30)).toBe(FLAME_MAX_SIZE);
    expect(flameSizeForStreak(365)).toBe(FLAME_MAX_SIZE);
  });

  it('grows with every day between day 1 and day 7', () => {
    const sizes = [1, 2, 3, 4, 5, 6, 7].map(flameSizeForStreak);
    for (let i = 1; i < sizes.length; i++) {
      expect(sizes[i]!).toBeGreaterThan(sizes[i - 1]!);
    }
  });

  it('handles invalid input by returning the smallest size', () => {
    expect(flameSizeForStreak(-3)).toBe(FLAME_MIN_SIZE);
    expect(flameSizeForStreak(Number.NaN)).toBe(FLAME_MIN_SIZE);
    expect(flameSizeForStreak(Number.POSITIVE_INFINITY)).toBe(FLAME_MIN_SIZE);
  });
});

describe('flameScaleForStreak', () => {
  it('is flameSizeForStreak divided by FLAME_MAX_SIZE', () => {
    for (const streakDays of [0, 1, 3, 7, 8, 30]) {
      expect(flameScaleForStreak(streakDays)).toBeCloseTo(flameSizeForStreak(streakDays) / FLAME_MAX_SIZE);
    }
  });

  it('reaches 1 at full size and stays there', () => {
    expect(flameScaleForStreak(7)).toBe(1);
    expect(flameScaleForStreak(30)).toBe(1);
  });

  it('is below 1 before full size', () => {
    expect(flameScaleForStreak(1)).toBeLessThan(1);
    expect(flameScaleForStreak(1)).toBeGreaterThan(0);
  });
});

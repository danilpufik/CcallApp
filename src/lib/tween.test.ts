import { easeOutCubic, tweenValue } from './tween';

describe('easeOutCubic', () => {
  it('is 0 at t=0 and 1 at t=1', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
  });

  it('matches the hand-computed value at t=0.5 (1 - 0.5^3 = 0.875)', () => {
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 9);
  });

  it('clamps below 0 and above 1', () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
  });
});

describe('tweenValue', () => {
  it('returns from exactly at t=0', () => {
    expect(tweenValue(0, 10, 0)).toBe(0);
  });

  it('returns to exactly at t=1 (no float drift)', () => {
    expect(tweenValue(0, 10, 1)).toBe(10);
  });

  it('snaps to to for any t > 1', () => {
    expect(tweenValue(0, 10, 1.5)).toBe(10);
  });

  it('snaps to from for any t < 0', () => {
    expect(tweenValue(0, 10, -0.5)).toBe(0);
  });

  it('matches the hand-computed midpoint (0 + (10-0) * 0.875 = 8.75)', () => {
    expect(tweenValue(0, 10, 0.5)).toBeCloseTo(8.75, 9);
  });

  it('works for a decreasing value (10 -> 0)', () => {
    // 10 + (0-10) * 0.875 = 10 - 8.75 = 1.25
    expect(tweenValue(10, 0, 0.5)).toBeCloseTo(1.25, 9);
  });

  it('works for negative values', () => {
    // -5 + (5 - (-5)) * 0.875 = -5 + 8.75 = 3.75
    expect(tweenValue(-5, 5, 0.5)).toBeCloseTo(3.75, 9);
  });

  it('returns the constant value unchanged when from === to', () => {
    expect(tweenValue(5, 5, 0.5)).toBe(5);
  });
});

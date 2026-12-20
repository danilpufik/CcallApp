import { getGoalFraction, getGoalProgress } from './goal-progress';

describe('getGoalProgress', () => {
  it('returns "none" when current is null', () => {
    expect(getGoalProgress(null, 70)).toEqual({ state: 'none', valueKg: 0 });
  });

  it('returns "none" when goal is null', () => {
    expect(getGoalProgress(70, null)).toEqual({ state: 'none', valueKg: 0 });
  });

  it('returns "none" when both are null', () => {
    expect(getGoalProgress(null, null)).toEqual({ state: 'none', valueKg: 0 });
  });

  it('returns "reached" for an exact match (diff 0)', () => {
    expect(getGoalProgress(70, 70)).toEqual({ state: 'reached', valueKg: 0 });
  });

  it('returns "reached" just inside the tolerance (diff 0.049)', () => {
    const result = getGoalProgress(70.049, 70);
    expect(result.state).toBe('reached');
    expect(result.valueKg).toBeCloseTo(0.049, 9);
  });

  it('returns "remaining" exactly at the tolerance boundary (diff 0.05)', () => {
    // 0.05 - 0 is exact in IEEE754 (no subtraction rounding) — unlike e.g.
    // 70.05 - 70, which lands at 0.049999999999997 and would flip this test.
    const result = getGoalProgress(0.05, 0);
    expect(result.state).toBe('remaining');
    expect(result.valueKg).toBe(0.05);
  });

  it('returns "remaining" with the absolute distance when current is below goal', () => {
    expect(getGoalProgress(65, 70)).toEqual({ state: 'remaining', valueKg: 5 });
  });

  it('returns "remaining" with the absolute distance when current is above goal (a gain target)', () => {
    expect(getGoalProgress(75, 70)).toEqual({ state: 'remaining', valueKg: 5 });
  });
});

describe('getGoalFraction', () => {
  it('computes progress for a weight-loss goal', () => {
    expect(getGoalFraction(100, 95, 90)).toBeCloseTo(0.5, 9);
  });

  it('computes progress for a weight-gain goal (mirrored automatically)', () => {
    expect(getGoalFraction(60, 65, 70)).toBeCloseTo(0.5, 9);
  });

  it('returns 1 when the goal is reached (within tolerance)', () => {
    expect(getGoalFraction(100, 90.02, 90)).toBe(1);
  });

  it('clamps to 1 when the current weight overshot the goal', () => {
    expect(getGoalFraction(100, 80, 90)).toBe(1);
  });

  it('returns 0 when start equals goal and current has not reached it', () => {
    expect(getGoalFraction(70, 75, 70)).toBe(0);
  });

  it('returns 1 when start equals goal and current already matches it', () => {
    expect(getGoalFraction(70, 70, 70)).toBe(1);
  });

  it('returns 0 when any value is missing', () => {
    expect(getGoalFraction(null, 95, 90)).toBe(0);
    expect(getGoalFraction(100, null, 90)).toBe(0);
    expect(getGoalFraction(100, 95, null)).toBe(0);
  });

  it('returns 0 for non-finite input', () => {
    expect(getGoalFraction(NaN, 95, 90)).toBe(0);
    expect(getGoalFraction(100, Infinity, 90)).toBe(0);
    expect(getGoalFraction(100, 95, -Infinity)).toBe(0);
  });
});

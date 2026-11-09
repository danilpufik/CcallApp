import { getGoalProgress } from './goal-progress';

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

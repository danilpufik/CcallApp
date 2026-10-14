import { getDefaultWaterGoalMl, getWaterGoalMl } from './water';

describe('getDefaultWaterGoalMl', () => {
  it('computes 33 ml/kg rounded to the nearest 50 ml', () => {
    // 70 * 33 = 2310; 2310 / 50 = 46.2 -> rounds to 46; 46 * 50 = 2300
    expect(getDefaultWaterGoalMl(70)).toBe(2300);
  });

  it('rounds up to the nearest 50 ml when past the midpoint', () => {
    // 45 * 33 = 1485; 1485 / 50 = 29.7 -> rounds to 30; 30 * 50 = 1500
    expect(getDefaultWaterGoalMl(45)).toBe(1500);
  });

  it('clamps a low result to the 1500 ml minimum', () => {
    // 40 * 33 = 1320; 1320 / 50 = 26.4 -> rounds to 26; 26 * 50 = 1300 -> clamped to 1500
    expect(getDefaultWaterGoalMl(40)).toBe(1500);
  });

  it('clamps a high result to the 4000 ml maximum', () => {
    // 150 * 33 = 4950; 4950 / 50 = 99 exactly; 99 * 50 = 4950 -> clamped to 4000
    expect(getDefaultWaterGoalMl(150)).toBe(4000);
  });
});

describe('getWaterGoalMl', () => {
  it('uses the profile value when set', () => {
    expect(getWaterGoalMl({ water_goal_ml: 2500, weight_kg: 70 })).toBe(2500);
  });

  it('falls back to the computed default when null', () => {
    expect(getWaterGoalMl({ water_goal_ml: null, weight_kg: 70 })).toBe(2300);
  });

  it('falls back to the computed default when undefined', () => {
    expect(getWaterGoalMl({ water_goal_ml: undefined, weight_kg: 70 })).toBe(2300);
  });
});

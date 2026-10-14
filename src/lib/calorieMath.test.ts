import { ACTIVITY_FACTORS, calculateBmr, calculateCalorieTargets, calculateTdee } from './calorieMath';

describe('calculateBmr', () => {
  it('computes BMR for a male (Mifflin-St Jeor: 10*w + 6.25*h - 5*a + 5)', () => {
    // 10*80 + 6.25*180 - 5*30 + 5 = 800 + 1125 - 150 + 5 = 1780
    expect(calculateBmr({ age: 30, sex: 'male', heightCm: 180, weightKg: 80 })).toBe(1780);
  });

  it('computes BMR for a female (Mifflin-St Jeor: 10*w + 6.25*h - 5*a - 161)', () => {
    // 10*60 + 6.25*165 - 5*25 - 161 = 600 + 1031.25 - 125 - 161 = 1345.25
    expect(calculateBmr({ age: 25, sex: 'female', heightCm: 165, weightKg: 60 })).toBe(1345.25);
  });
});

describe('calculateTdee', () => {
  const bmr = 1780;

  it('multiplies BMR by each activity factor', () => {
    expect(calculateTdee(bmr, 'sedentary')).toBeCloseTo(bmr * ACTIVITY_FACTORS.sedentary);
    expect(calculateTdee(bmr, 'light')).toBeCloseTo(bmr * ACTIVITY_FACTORS.light);
    expect(calculateTdee(bmr, 'moderate')).toBeCloseTo(bmr * ACTIVITY_FACTORS.moderate);
    expect(calculateTdee(bmr, 'active')).toBeCloseTo(bmr * ACTIVITY_FACTORS.active);
    expect(calculateTdee(bmr, 'very_active')).toBeCloseTo(bmr * ACTIVITY_FACTORS.very_active);
  });

  it('uses the documented activity factors', () => {
    expect(ACTIVITY_FACTORS).toEqual({
      sedentary: 1.2,
      light: 1.375,
      moderate: 1.55,
      active: 1.725,
      very_active: 1.9,
    });
  });
});

describe('calculateCalorieTargets', () => {
  it('computes a weight-loss target at a normal (uncapped) pace, no warnings', () => {
    // bmr = 10*80 + 6.25*180 - 5*30 + 5 = 1780; tdee = 1780 * 1.55 (moderate) = 2759
    // deltaKg = 75 - 80 = -5; requestedDailyAdjustment = (5*7700)/(10*7) = 550 (<= 1100 cap)
    // dailyCalorieTarget = round(2759 - 550) = 2209 (>= male floor 1500)
    const result = calculateCalorieTargets({
      age: 30,
      sex: 'male',
      heightCm: 180,
      weightKg: 80,
      goalWeightKg: 75,
      timeframeWeeks: 10,
      activityLevel: 'moderate',
    });

    expect(result.bmr).toBe(1780);
    expect(result.tdee).toBe(2759);
    expect(result.dailyCalorieTarget).toBe(2209);
    // paceKgPerWeek = |2759 - 2209| * 7 / 7700 = 0.5
    expect(result.paceKgPerWeek).toBeCloseTo(0.5);
    expect(result.warnings).toEqual([]);
  });

  it('computes a weight-gain target at a normal (uncapped) pace, no warnings', () => {
    // bmr = 10*60 + 6.25*165 - 5*25 - 161 = 1345.25; tdee = 1345.25 * 1.375 (light) = 1849.71875
    // deltaKg = 65 - 60 = 5; requestedDailyAdjustment = (5*7700)/(10*7) = 550 (<= 1100 cap)
    // dailyCalorieTarget = round(1849.71875 + 550) = round(2399.71875) = 2400 (>= female floor 1200)
    const result = calculateCalorieTargets({
      age: 25,
      sex: 'female',
      heightCm: 165,
      weightKg: 60,
      goalWeightKg: 65,
      timeframeWeeks: 10,
      activityLevel: 'light',
    });

    // calculateCalorieTargets rounds bmr/tdee in its result (unlike calculateBmr itself)
    expect(result.bmr).toBe(1345);
    expect(result.dailyCalorieTarget).toBe(2400);
    expect(result.warnings).toEqual([]);
  });

  it('applies zero adjustment when the goal equals the current weight, no warnings', () => {
    // Same bmr/tdee as the first case (2759), but deltaKg = 0 => no adjustment at all.
    const result = calculateCalorieTargets({
      age: 30,
      sex: 'male',
      heightCm: 180,
      weightKg: 80,
      goalWeightKg: 80,
      timeframeWeeks: 12,
      activityLevel: 'moderate',
    });

    expect(result.dailyCalorieTarget).toBe(2759);
    expect(result.paceKgPerWeek).toBeCloseTo(0);
    expect(result.warnings).toEqual([]);
  });

  it('caps the pace at 1 kg/week and reports calorieMath.warnings.paceCapped', () => {
    // bmr = 10*100 + 6.25*180 - 5*30 + 5 = 1980; tdee = 1980 * 1.725 (active) = 3415.5
    // deltaKg = 85 - 100 = -15; requestedDailyAdjustment = (15*7700)/(4*7) = 4125 (> 1100 cap)
    // dailyAdjustment capped to 1100; achievableWeeks = ceil((15*7700)/1100/7) = ceil(15) = 15
    // dailyCalorieTarget = round(3415.5 - 1100) = round(2315.5) = 2316 (>= male floor 1500, no floor warning)
    const result = calculateCalorieTargets({
      age: 30,
      sex: 'male',
      heightCm: 180,
      weightKg: 100,
      goalWeightKg: 85,
      timeframeWeeks: 4,
      activityLevel: 'active',
    });

    expect(result.dailyCalorieTarget).toBe(2316);
    expect(result.warnings).toEqual([
      {
        key: 'calorieMath.warnings.paceCapped',
        params: { timeframeWeeks: 4, maxPace: 1, achievableWeeks: 15 },
      },
    ]);
    // paceKgPerWeek = |3415.5 - 2316| * 7 / 7700 = 1099.5 * 7 / 7700
    expect(result.paceKgPerWeek).toBeCloseTo((1099.5 * 7) / 7700);
  });

  it('clamps to the male safety floor (1500 kcal) and reports calorieMath.warnings.belowSafetyFloor', () => {
    // bmr = 10*70 + 6.25*170 - 5*50 + 5 = 1517.5; tdee = 1517.5 * 1.2 (sedentary) = 1821
    // deltaKg = 60 - 70 = -10; requestedDailyAdjustment = (10*7700)/(20*7) = 550 (<= 1100, not capped)
    // raw target = round(1821 - 550) = 1271 (< male floor 1500) => clamped to 1500
    const result = calculateCalorieTargets({
      age: 50,
      sex: 'male',
      heightCm: 170,
      weightKg: 70,
      goalWeightKg: 60,
      timeframeWeeks: 20,
      activityLevel: 'sedentary',
    });

    expect(result.dailyCalorieTarget).toBe(1500);
    expect(result.warnings).toEqual([
      { key: 'calorieMath.warnings.belowSafetyFloor', params: { target: 1271, floor: 1500 } },
    ]);
  });

  it('clamps to the female safety floor (1200 kcal) and reports calorieMath.warnings.belowSafetyFloor', () => {
    // bmr = 10*55 + 6.25*160 - 5*45 - 161 = 1164; tdee = 1164 * 1.2 (sedentary) = 1396.8
    // deltaKg = 48 - 55 = -7; requestedDailyAdjustment = (7*7700)/(20*7) = 385 (<= 1100, not capped)
    // raw target = round(1396.8 - 385) = round(1011.8) = 1012 (< female floor 1200) => clamped to 1200
    const result = calculateCalorieTargets({
      age: 45,
      sex: 'female',
      heightCm: 160,
      weightKg: 55,
      goalWeightKg: 48,
      timeframeWeeks: 20,
      activityLevel: 'sedentary',
    });

    expect(result.dailyCalorieTarget).toBe(1200);
    expect(result.warnings).toEqual([
      { key: 'calorieMath.warnings.belowSafetyFloor', params: { target: 1012, floor: 1200 } },
    ]);
  });

  it('floors carbs at 0 and reports calorieMath.warnings.carbsFloored when macros overshoot the target', () => {
    // bmr = 10*130 + 6.25*165 - 5*50 - 161 = 1920.25; tdee = 1920.25 * 1.2 (sedentary) = 2304.3
    // deltaKg = 100 - 130 = -30; requestedDailyAdjustment = (30*7700)/(10*7) = 3300 (> 1100, capped)
    // dailyCalorieTarget = round(2304.3 - 1100) = round(1204.3) = 1204 (>= female floor 1200)
    // dailyProteinG = round(130*1.8) = 234 (936 kcal); dailyFatG = round(1204*0.25/9) = 33 (297 kcal)
    // remaining = 1204 - 936 - 297 = -29 < 0 => carbs floored to 0
    const result = calculateCalorieTargets({
      age: 50,
      sex: 'female',
      heightCm: 165,
      weightKg: 130,
      goalWeightKg: 100,
      timeframeWeeks: 10,
      activityLevel: 'sedentary',
    });

    expect(result.dailyCalorieTarget).toBe(1204);
    expect(result.dailyCarbsG).toBe(0);
    expect(result.warnings).toContainEqual({ key: 'calorieMath.warnings.carbsFloored' });
  });

  it('keeps protein*4 + carbs*4 + fat*9 within a small rounding tolerance of the target, across several cases', () => {
    const cases: Parameters<typeof calculateCalorieTargets>[0][] = [
      { age: 30, sex: 'male', heightCm: 180, weightKg: 80, goalWeightKg: 75, timeframeWeeks: 10, activityLevel: 'moderate' },
      { age: 25, sex: 'female', heightCm: 165, weightKg: 60, goalWeightKg: 65, timeframeWeeks: 10, activityLevel: 'light' },
      { age: 30, sex: 'male', heightCm: 180, weightKg: 80, goalWeightKg: 80, timeframeWeeks: 12, activityLevel: 'moderate' },
      { age: 30, sex: 'male', heightCm: 180, weightKg: 100, goalWeightKg: 85, timeframeWeeks: 4, activityLevel: 'active' },
      { age: 50, sex: 'male', heightCm: 170, weightKg: 70, goalWeightKg: 60, timeframeWeeks: 20, activityLevel: 'sedentary' },
      { age: 45, sex: 'female', heightCm: 160, weightKg: 55, goalWeightKg: 48, timeframeWeeks: 20, activityLevel: 'sedentary' },
    ];

    for (const input of cases) {
      const result = calculateCalorieTargets(input);
      const reconstructed = result.dailyProteinG * 4 + result.dailyCarbsG * 4 + result.dailyFatG * 9;
      expect(Math.abs(reconstructed - result.dailyCalorieTarget)).toBeLessThanOrEqual(5);
    }
  });
});

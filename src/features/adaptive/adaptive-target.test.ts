import { ADAPTIVE_WINDOW_DAYS, computeAdaptiveCheckIn, type AdaptiveCheckInInput, type IntakeEntry, type WeightEntry } from './adaptive-target';

const BASE = new Date(2026, 0, 1);

function d(offsetDays: number): string {
  const date = new Date(BASE);
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function flatWeights(kg: number, offsets: number[]): WeightEntry[] {
  return offsets.map((offset) => ({ date: d(offset), weightKg: kg }));
}

function linearWeights(startKg: number, kgPerDay: number, offsets: number[]): WeightEntry[] {
  return offsets.map((offset) => ({ date: d(offset), weightKg: startKg + kgPerDay * offset }));
}

function flatIntake(calories: number, offsets: number[]): IntakeEntry[] {
  return offsets.map((offset) => ({ date: d(offset), calories }));
}

describe('computeAdaptiveCheckIn', () => {
  it('reports insufficient data when there are too few weigh-ins', () => {
    const input: AdaptiveCheckInInput = {
      weights: flatWeights(80, [0, 20]),
      intake: flatIntake(2000, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
      currentCalorieTarget: 2000,
      goalWeightKg: 80,
      timeframeWeeks: 8,
      sex: 'male',
      today: d(20),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).toBe('insufficient');
    if (result.status === 'insufficient') {
      expect(result.missing).toEqual({ foodLogDays: 0, weightEntries: 2 });
    }
  });

  it('never treats a day without a food-log entry as 0 calories', () => {
    const input: AdaptiveCheckInInput = {
      weights: flatWeights(70, [0, 3, 6, 10]),
      intake: flatIntake(2000, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
      currentCalorieTarget: 2000,
      goalWeightKg: 70,
      timeframeWeeks: 8,
      sex: 'male',
      today: d(13),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).toBe('on-track');
    if (result.status !== 'insufficient') {
      // 10 logged days average to 2000, NOT 20000 / ADAPTIVE_WINDOW_DAYS (21) ≈ 952.
      expect(result.avgIntake).toBe(2000);
      expect(ADAPTIVE_WINDOW_DAYS).toBe(21);
    }
  });

  it('is on-track when estimated TDEE already matches the current target (stable weight)', () => {
    const input: AdaptiveCheckInInput = {
      weights: flatWeights(80, [0, 3, 6, 9, 12, 15, 18, 21]),
      intake: flatIntake(2200, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
      currentCalorieTarget: 2200,
      goalWeightKg: 80,
      timeframeWeeks: 8,
      sex: 'male',
      today: d(21),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).toBe('on-track');
    if (result.status === 'on-track') {
      expect(result.estimatedTdee).toBe(2200);
      expect(result.slopeKgPerWeek).toBeCloseTo(0);
      expect(result.confidence).toBe('medium');
    }
  });

  it('suggests raising the target when losing weight faster than intake alone explains, capped at 250 kcal per check-in', () => {
    const input: AdaptiveCheckInInput = {
      weights: linearWeights(82, -0.5 / 7, [0, 5, 10, 15, 20]),
      intake: flatIntake(1800, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
      currentCalorieTarget: 1400,
      goalWeightKg: 82 + (-0.5 / 7) * 20 - 5,
      timeframeWeeks: 10,
      sex: 'male',
      today: d(20),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.estimatedTdee).toBe(2350);
      expect(result.slopeKgPerWeek).toBeCloseTo(-0.5);
      // Raw suggestion would be 1800 (1400 + 400), but the cap limits the
      // change to +250 kcal from the current target in one check-in.
      expect(result.suggestedTarget).toBe(1650);
      expect(result.deltaFromCurrent).toBe(250);
      expect(result.confidence).toBe('medium');
    }
  });

  it('suggests lowering the target when gaining weight faster than intake alone explains', () => {
    const input: AdaptiveCheckInInput = {
      weights: linearWeights(80, 0.3 / 7, [0, 4, 8, 12, 16, 20]),
      intake: flatIntake(2800, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]),
      currentCalorieTarget: 2900,
      goalWeightKg: 80 + (0.3 / 7) * 20 + 4,
      timeframeWeeks: 8,
      sex: 'male',
      today: d(20),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      expect(result.estimatedTdee).toBeCloseTo(2470, 0);
      expect(result.slopeKgPerWeek).toBeCloseTo(0.3);
      expect(result.suggestedTarget).toBe(3020);
      expect(result.deltaFromCurrent).toBe(120);
      expect(result.confidence).toBe('high');
    }
  });

  it('never suggests a target below the sex-specific safety floor', () => {
    const input: AdaptiveCheckInInput = {
      weights: flatWeights(70, [0, 3, 6, 10]),
      intake: flatIntake(1200, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
      currentCalorieTarget: 1400,
      goalWeightKg: 67,
      timeframeWeeks: 2,
      sex: 'female',
      today: d(13),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).toBe('ok');
    if (result.status === 'ok') {
      // Raw estimate (1200 - 1100 capped daily deficit = 100) is well below
      // the female safety floor (1200), so the floor wins.
      expect(result.suggestedTarget).toBe(1200);
      expect(result.confidence).toBe('low');
    }
  });

  it('excludes suspiciously low days (<40% of target or <800 kcal) from the average', () => {
    const normalDays = flatIntake(2200, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    // One sick day at 300 kcal — well under both the 800 floor and 40% of
    // the 2200 target (880) — would pull a naive 14-day average down to
    // ~2064, which would wrongly suggest a target well below the stable
    // estimatedTdee of 2200 this test otherwise expects.
    const input: AdaptiveCheckInInput = {
      weights: flatWeights(80, [0, 3, 6, 9, 12, 15, 18, 21]),
      intake: [...normalDays, { date: d(13), calories: 300 }],
      currentCalorieTarget: 2200,
      goalWeightKg: 80,
      timeframeWeeks: 8,
      sex: 'male',
      today: d(21),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).toBe('on-track');
    if (result.status === 'on-track') {
      expect(result.avgIntake).toBe(2200);
    }
  });

  it('falls back to averaging every logged day when all of them look suspiciously low', () => {
    const input: AdaptiveCheckInInput = {
      weights: flatWeights(80, [0, 3, 6, 9, 12, 15, 18, 21]),
      intake: flatIntake(300, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
      currentCalorieTarget: 2200,
      goalWeightKg: 80,
      timeframeWeeks: 8,
      sex: 'male',
      today: d(21),
    };

    const result = computeAdaptiveCheckIn(input);

    expect(result.status).not.toBe('insufficient');
    if (result.status !== 'insufficient') {
      expect(result.avgIntake).toBe(300);
    }
  });

  it('falls back to direction-only pacing when timeframeWeeks is missing', () => {
    const withTimeframe = computeAdaptiveCheckIn({
      weights: linearWeights(82, -0.5 / 7, [0, 5, 10, 15, 20]),
      intake: flatIntake(1800, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]),
      currentCalorieTarget: 1400,
      goalWeightKg: 60,
      timeframeWeeks: undefined,
      sex: 'male',
      today: d(20),
    });

    expect(withTimeframe.status).toBe('ok');
    if (withTimeframe.status === 'ok') {
      // Direction-only (deltaKg < 0) at the max safe pace (1100 kcal/day):
      // 2350 - 1100 = 1250, floored to the male safety floor (1500), which
      // is within the ±250 window around the current target (1400).
      expect(withTimeframe.suggestedTarget).toBe(1500);
    }
  });
});

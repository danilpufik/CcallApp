import type { WeightEntry } from '@/features/adaptive/adaptive-target';

import { classifyWeeklyReviewDay, computeWeeklyReview, type WeeklyReviewDay, type WeeklyReviewInput } from './weekly-review';

const BASE = new Date(2026, 0, 15);

function d(offsetDays: number): string {
  const date = new Date(BASE);
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// The 7 reviewed days always end at "yesterday" (offset -1) — "today" is
// offset 0 (= BASE), matching computeWeeklyReview's own convention of
// deriving "today" as the day after the last entry in `days`.
const WEEK_OFFSETS = [-7, -6, -5, -4, -3, -2, -1];

function day(offset: number, kcal: number, proteinG: number, logged = true): WeeklyReviewDay {
  return { date: d(offset), kcal, proteinG, logged };
}

function fullWeek(kcal: number, proteinG: number): WeeklyReviewDay[] {
  return WEEK_OFFSETS.map((offset) => day(offset, kcal, proteinG));
}

function flatWeights(kg: number, offsets: number[]): WeightEntry[] {
  return offsets.map((offset) => ({ date: d(offset), weightKg: kg }));
}

function linearWeights(startKg: number, kgPerDay: number, offsets: number[]): WeightEntry[] {
  return offsets.map((offset) => ({ date: d(offset), weightKg: startKg + kgPerDay * offset }));
}

const BASE_INPUT: Omit<WeeklyReviewInput, 'days' | 'weights'> = {
  calorieTarget: 2000,
  proteinTargetG: 150,
  goalWeightKg: 70,
  currentWeightKg: 80,
};

describe('computeWeeklyReview', () => {
  it('handles empty data without crashing', () => {
    const result = computeWeeklyReview({ ...BASE_INPUT, days: [], weights: [] });

    expect(result).toEqual({
      status: 'insufficient',
      loggedDays: 0,
      daysOnTarget: 0,
      avgKcal: null,
      avgProteinG: null,
      proteinHitDays: null,
      weightChangeKg: null,
      etaWeeks: null,
      etaDate: null,
    });
  });

  it('reports a full 7/7 week: on-target days, averages, protein hits, and weight change', () => {
    const result = computeWeeklyReview({
      ...BASE_INPUT,
      days: fullWeek(2000, 150),
      weights: [
        { date: d(-7), weightKg: 80 },
        { date: d(-1), weightKg: 79 },
      ],
    });

    expect(result.status).toBe('ok');
    expect(result.loggedDays).toBe(7);
    expect(result.daysOnTarget).toBe(7);
    expect(result.avgKcal).toBeCloseTo(2000, 5);
    expect(result.avgProteinG).toBeCloseTo(150, 5);
    expect(result.proteinHitDays).toBe(7);
    expect(result.weightChangeKg).toBeCloseTo(-1, 5);
  });

  it('excludes a day outside the +/-10% tolerance from daysOnTarget but keeps it in the average', () => {
    const days = [...WEEK_OFFSETS.slice(0, 6).map((offset) => day(offset, 2000, 150)), day(-1, 2300, 150)];
    const result = computeWeeklyReview({ ...BASE_INPUT, days, weights: [] });

    expect(result.daysOnTarget).toBe(6);
    expect(result.avgKcal).toBeCloseTo((2000 * 6 + 2300) / 7, 5);
  });

  it('treats a suspiciously-low-calorie day as an incomplete record: excluded from the average and on-target count, but still a logged day', () => {
    const days = [
      ...WEEK_OFFSETS.slice(0, 5).map((offset) => day(offset, 2000, 150)),
      day(-2, 500, 150), // below max(800, 40% of 2000) — incomplete record
      day(-1, 0, 0, false), // never logged at all
    ];
    const result = computeWeeklyReview({ ...BASE_INPUT, days, weights: [] });

    expect(result.loggedDays).toBe(6);
    expect(result.daysOnTarget).toBe(5);
    expect(result.avgKcal).toBeCloseTo(2000, 5);
    expect(result.proteinHitDays).toBe(5);
  });

  it('returns null averages when fewer than 3 days have a complete record', () => {
    const days = [
      day(-7, 2000, 150),
      day(-6, 2000, 150),
      day(-5, 0, 0, false),
      day(-4, 0, 0, false),
      day(-3, 0, 0, false),
      day(-2, 0, 0, false),
      day(-1, 0, 0, false),
    ];
    const result = computeWeeklyReview({ ...BASE_INPUT, days, weights: [] });

    expect(result.loggedDays).toBe(2);
    expect(result.status).toBe('insufficient');
    expect(result.avgKcal).toBeNull();
    expect(result.avgProteinG).toBeNull();
    expect(result.proteinHitDays).toBeNull();
  });

  it('suppresses the ETA when the trend moves away from the goal', () => {
    // Goal is 70kg (losing), but the trend over the last ~28 days is a GAIN.
    const result = computeWeeklyReview({
      ...BASE_INPUT,
      days: fullWeek(2000, 150),
      weights: linearWeights(78, 1 / 70, [-28, -21, -14, -7, -1]), // gaining ~0.1kg/week
    });

    expect(result.etaWeeks).toBeNull();
    expect(result.etaDate).toBeNull();
  });

  it('suppresses the ETA with fewer than 4 weigh-ins even if the trend qualifies', () => {
    const result = computeWeeklyReview({
      ...BASE_INPUT,
      days: fullWeek(2000, 150),
      weights: linearWeights(90.4, -1 / 70, [-28, -14, -1]), // only 3 points, losing toward goal
    });

    expect(result.etaWeeks).toBeNull();
    expect(result.etaDate).toBeNull();
  });

  it('caps the ETA at 104 weeks: exactly at the cap is kept, just past it is suppressed', () => {
    // kgPerDay = -0.5 and the goal weights below are all exact powers-of-two
    // fractions, so the OLS slope comes out to exactly -3.5 kg/week with no
    // floating-point drift — keeps this boundary test from flaking on FP
    // rounding right at the 104-week edge.
    const weights = linearWeights(440, -0.5, [-28, -21, -14, -7, -1]);

    const atCap = computeWeeklyReview({
      ...BASE_INPUT,
      goalWeightKg: 76, // |440 - 76| / 3.5 per week = 104 weeks exactly
      currentWeightKg: 440,
      days: fullWeek(2000, 150),
      weights,
    });
    expect(atCap.etaWeeks).toBe(104);
    expect(atCap.etaDate).not.toBeNull();

    const pastCap = computeWeeklyReview({
      ...BASE_INPUT,
      goalWeightKg: 72.5, // |440 - 72.5| / 3.5 per week = 105 weeks
      currentWeightKg: 440,
      days: fullWeek(2000, 150),
      weights,
    });
    expect(pastCap.etaWeeks).toBeNull();
    expect(pastCap.etaDate).toBeNull();
  });

  it('never divides by zero: a flat weight trend yields no ETA, not NaN/Infinity', () => {
    const result = computeWeeklyReview({
      ...BASE_INPUT,
      days: fullWeek(2000, 150),
      weights: flatWeights(80, [-28, -21, -14, -7, -1]),
    });

    expect(result.etaWeeks).toBeNull();
    expect(result.etaDate).toBeNull();
  });

  it('never divides by zero when already at the goal weight', () => {
    const result = computeWeeklyReview({
      ...BASE_INPUT,
      goalWeightKg: 80,
      currentWeightKg: 80,
      days: fullWeek(2000, 150),
      weights: linearWeights(80, -1 / 70, [-28, -21, -14, -7, -1]),
    });

    expect(result.etaWeeks).toBeNull();
    expect(result.etaDate).toBeNull();
  });

  it('computes weightChangeKg only from weigh-ins inside the 7-day window, not the wider trend window', () => {
    const result = computeWeeklyReview({
      ...BASE_INPUT,
      days: fullWeek(2000, 150),
      weights: [
        { date: d(-20), weightKg: 85 }, // outside the 7-day window
        { date: d(-6), weightKg: 80 },
        { date: d(-2), weightKg: 78 },
      ],
    });

    expect(result.weightChangeKg).toBeCloseTo(-2, 5);
  });

  it('returns null weightChangeKg with fewer than 2 weigh-ins in the window', () => {
    const result = computeWeeklyReview({
      ...BASE_INPUT,
      days: fullWeek(2000, 150),
      weights: [{ date: d(-3), weightKg: 80 }],
    });

    expect(result.weightChangeKg).toBeNull();
  });
});

describe('classifyWeeklyReviewDay', () => {
  it('classifies an unlogged day regardless of its (unused) numbers', () => {
    expect(classifyWeeklyReviewDay(day(-1, 0, 0, false), 2000)).toBe('unlogged');
  });

  it('classifies a suspiciously-low-calorie day as off-target, not a 3rd state', () => {
    expect(classifyWeeklyReviewDay(day(-1, 500, 150), 2000)).toBe('off-target');
  });

  it('classifies a logged day within +/-10% of target as on-target', () => {
    expect(classifyWeeklyReviewDay(day(-1, 2100, 150), 2000)).toBe('on-target');
  });

  it('classifies a logged day outside +/-10% of target as off-target', () => {
    expect(classifyWeeklyReviewDay(day(-1, 2300, 150), 2000)).toBe('off-target');
  });
});

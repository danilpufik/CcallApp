import {
  daysSinceEpoch,
  LOW_INTAKE_FLOOR_KCAL,
  LOW_INTAKE_TARGET_RATIO,
  weightTrendSlopePerDay,
  type WeightEntry,
} from '@/features/adaptive/adaptive-target';
import { addDays } from '@/lib/date';

export const ON_TARGET_TOLERANCE_PERCENT = 10;
const MIN_FULL_RECORD_DAYS_FOR_AVERAGES = 3;
const MIN_LOGGED_DAYS = 3;
const PROTEIN_HIT_RATIO = 0.9;

const MIN_ETA_WEIGHT_ENTRIES = 4;
const MIN_ETA_SPAN_DAYS = 10;
const MIN_ETA_SPEED_KG_PER_WEEK = 0.05;
const MAX_ETA_WEEKS = 104;

export interface WeeklyReviewDay {
  date: string;
  kcal: number;
  proteinG: number;
  logged: boolean;
}

export interface WeeklyReviewInput {
  /** Exactly the 7 full days being reviewed, oldest first, ending yesterday
   * — "today" for the ETA projection is derived as the day after the last
   * entry here, never read from the system clock (keeps this pure). */
  days: WeeklyReviewDay[];
  calorieTarget: number;
  proteinTargetG: number;
  /** ~28 days of weigh-ins, for the linear-trend ETA projection. */
  weights: WeightEntry[];
  goalWeightKg: number;
  currentWeightKg: number;
}

export interface WeeklyReviewResult {
  status: 'insufficient' | 'ok';
  loggedDays: number;
  daysOnTarget: number;
  avgKcal: number | null;
  avgProteinG: number | null;
  proteinHitDays: number | null;
  weightChangeKg: number | null;
  etaWeeks: number | null;
  etaDate: string | null;
}

// A day this far under the calorie target looks like a sick day / forgotten
// entry rather than a real deficit — same rule use-adaptive-check-in.ts
// applies, reused (not duplicated) from adaptive-target.ts.
function isLowIntakeDay(kcal: number, calorieTarget: number): boolean {
  const threshold = Math.max(LOW_INTAKE_FLOOR_KCAL, calorieTarget * LOW_INTAKE_TARGET_RATIO);
  return kcal < threshold;
}

export type WeeklyReviewDayStatus = 'on-target' | 'off-target' | 'unlogged';

/** Per-day classification for the 7-dot indicator — mirrors
 * computeWeeklyReview's own on-target/incomplete-record rules exactly (an
 * incomplete record reads as "off-target" here, same as it's excluded from
 * daysOnTarget above) so the dots and the aggregate count can never
 * disagree. */
export function classifyWeeklyReviewDay(day: WeeklyReviewDay, calorieTarget: number): WeeklyReviewDayStatus {
  if (!day.logged) {
    return 'unlogged';
  }
  if (isLowIntakeDay(day.kcal, calorieTarget)) {
    return 'off-target';
  }
  const lower = calorieTarget * (1 - ON_TARGET_TOLERANCE_PERCENT / 100);
  const upper = calorieTarget * (1 + ON_TARGET_TOLERANCE_PERCENT / 100);
  return day.kcal >= lower && day.kcal <= upper ? 'on-target' : 'off-target';
}

/** A free weekly summary over the last 7 full days (yesterday and earlier)
 * plus a longer-window weight trend — no side effects, no system clock
 * reads. See use-weekly-review.ts for the query composition. */
export function computeWeeklyReview(input: WeeklyReviewInput): WeeklyReviewResult {
  const { days, calorieTarget, proteinTargetG, weights, goalWeightKg, currentWeightKg } = input;

  const loggedDays = days.filter((day) => day.logged).length;
  // Excluded only from the average/on-target count, never from loggedDays —
  // a logged day is still a logged day (same rule as adaptive-target.ts).
  const fullRecordDays = days.filter((day) => day.logged && !isLowIntakeDay(day.kcal, calorieTarget));

  const lower = calorieTarget * (1 - ON_TARGET_TOLERANCE_PERCENT / 100);
  const upper = calorieTarget * (1 + ON_TARGET_TOLERANCE_PERCENT / 100);
  const daysOnTarget = calorieTarget > 0 ? fullRecordDays.filter((day) => day.kcal >= lower && day.kcal <= upper).length : 0;

  let avgKcal: number | null = null;
  let avgProteinG: number | null = null;
  let proteinHitDays: number | null = null;
  if (fullRecordDays.length >= MIN_FULL_RECORD_DAYS_FOR_AVERAGES) {
    avgKcal = fullRecordDays.reduce((sum, day) => sum + day.kcal, 0) / fullRecordDays.length;
    avgProteinG = fullRecordDays.reduce((sum, day) => sum + day.proteinG, 0) / fullRecordDays.length;
    proteinHitDays = fullRecordDays.filter((day) => day.proteinG >= proteinTargetG * PROTEIN_HIT_RATIO).length;
  }

  // weightChangeKg: first vs last weigh-in strictly within this same 7-day
  // window (not the wider ~28-day trend window below).
  let weightChangeKg: number | null = null;
  if (days.length > 0) {
    const windowStart = days[0]!.date;
    const windowEnd = days[days.length - 1]!.date;
    const windowWeights = weights
      .filter((entry) => entry.date >= windowStart && entry.date <= windowEnd)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (windowWeights.length >= 2) {
      weightChangeKg = windowWeights[windowWeights.length - 1]!.weightKg - windowWeights[0]!.weightKg;
    }
  }

  // etaWeeks/etaDate: linear (OLS) trend over the full ~28-day `weights`
  // window — only surfaced when the trend is both real and moving toward
  // the goal; never a medical claim, just "at this pace".
  let etaWeeks: number | null = null;
  let etaDate: string | null = null;
  const sortedWeights = [...weights].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const weightSpanDays =
    sortedWeights.length >= 2
      ? daysSinceEpoch(sortedWeights[sortedWeights.length - 1]!.date) - daysSinceEpoch(sortedWeights[0]!.date)
      : 0;

  if (days.length > 0 && sortedWeights.length >= MIN_ETA_WEIGHT_ENTRIES && weightSpanDays >= MIN_ETA_SPAN_DAYS) {
    const deltaKg = goalWeightKg - currentWeightKg;
    const slopeKgPerWeek = weightTrendSlopePerDay(sortedWeights) * 7;
    const movesTowardGoal = deltaKg > 0 ? slopeKgPerWeek > 0 : deltaKg < 0 ? slopeKgPerWeek < 0 : false;

    if (movesTowardGoal && Math.abs(slopeKgPerWeek) >= MIN_ETA_SPEED_KG_PER_WEEK) {
      const weeks = Math.abs(deltaKg) / Math.abs(slopeKgPerWeek);
      if (weeks <= MAX_ETA_WEEKS) {
        etaWeeks = weeks;
        const today = addDays(days[days.length - 1]!.date, 1);
        etaDate = addDays(today, Math.round(weeks * 7));
      }
    }
  }

  return {
    status: loggedDays < MIN_LOGGED_DAYS ? 'insufficient' : 'ok',
    loggedDays,
    daysOnTarget,
    avgKcal,
    avgProteinG,
    proteinHitDays,
    weightChangeKg,
    etaWeeks,
    etaDate,
  };
}

import { CALORIES_PER_KG, calculateSignedDailyAdjustment, safetyFloorKcal, type Sex } from '@/lib/calorieMath';

export const ADAPTIVE_WINDOW_DAYS = 21;

const MIN_WINDOW_DAYS = 14;
// Exported — `InsightsWarmupCard`'s two progress bars read these directly
// instead of hard-coding "10"/"4" a second time.
export const MIN_FOOD_LOG_DAYS = 10;
export const MIN_WEIGHT_ENTRIES = 4;
const MIN_WEIGHT_SPAN_DAYS = 10;
const MAX_ADJUSTMENT_PER_CHECKIN_KCAL = 250;
const ON_TRACK_THRESHOLD_KCAL = 50;

// A day this far under the current target (or under this absolute floor,
// whichever is higher) is treated as a sick day / forgotten-to-log-the-rest
// day rather than a real deficit — averaging it in would skew the estimated
// TDEE down and suggest a lower target than the user's actual eating
// supports. Excluded only from the average, never from foodLogDays/
// confidence — a logged day is still a logged day.
export const LOW_INTAKE_FLOOR_KCAL = 800;
export const LOW_INTAKE_TARGET_RATIO = 0.4;

const HIGH_CONFIDENCE_FOOD_LOG_DAYS = 18;
const HIGH_CONFIDENCE_WEIGHT_ENTRIES = 6;
const MEDIUM_CONFIDENCE_FOOD_LOG_DAYS = 14;
const MEDIUM_CONFIDENCE_WEIGHT_ENTRIES = 5;

export interface WeightEntry {
  date: string;
  weightKg: number;
}

export interface IntakeEntry {
  date: string;
  calories: number;
}

export type AdaptiveConfidence = 'low' | 'medium' | 'high';

export interface AdaptiveCheckInInput {
  weights: WeightEntry[];
  intake: IntakeEntry[];
  currentCalorieTarget: number;
  goalWeightKg: number;
  timeframeWeeks?: number;
  sex: Sex;
  /** "Today" as a YYYY-MM-DD string, passed explicitly for testability. */
  today: string;
}

export interface AdaptiveCheckInInsufficient {
  status: 'insufficient';
  missing: { foodLogDays: number; weightEntries: number };
}

export interface AdaptiveCheckInOnTrack {
  status: 'on-track';
  estimatedTdee: number;
  slopeKgPerWeek: number;
  avgIntake: number;
  confidence: AdaptiveConfidence;
}

export interface AdaptiveCheckInOk {
  status: 'ok';
  estimatedTdee: number;
  suggestedTarget: number;
  deltaFromCurrent: number;
  slopeKgPerWeek: number;
  avgIntake: number;
  confidence: AdaptiveConfidence;
}

export type AdaptiveCheckInResult = AdaptiveCheckInInsufficient | AdaptiveCheckInOnTrack | AdaptiveCheckInOk;

/** Days since a fixed local epoch — only ever used to diff two dates from
 * this same function, so the absolute value doesn't matter. Mirrors
 * `date.ts`'s `addDays`/`getLocalDateString` local-Date-arithmetic idiom. */
export function daysSinceEpoch(dateString: string): number {
  const [year, month, day] = dateString.split('-').map(Number);
  return Math.floor(new Date(year, month - 1, day).getTime() / 86_400_000);
}

/** OLS slope (kg/day) of weight over time. Needs at least 2 distinct days;
 * returns 0 for a single point or a set of entries all on the same day. */
export function weightTrendSlopePerDay(weights: WeightEntry[]): number {
  const points = weights.map((entry) => ({ x: daysSinceEpoch(entry.date), y: entry.weightKg }));
  const n = points.length;
  if (n < 2) {
    return 0;
  }

  const sumX = points.reduce((sum, point) => sum + point.x, 0);
  const sumY = points.reduce((sum, point) => sum + point.y, 0);
  const sumXY = points.reduce((sum, point) => sum + point.x * point.y, 0);
  const sumXX = points.reduce((sum, point) => sum + point.x * point.x, 0);

  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) {
    return 0;
  }

  return (n * sumXY - sumX * sumY) / denominator;
}

function resolveConfidence(foodLogDays: number, weightEntries: number): AdaptiveConfidence {
  if (foodLogDays >= HIGH_CONFIDENCE_FOOD_LOG_DAYS && weightEntries >= HIGH_CONFIDENCE_WEIGHT_ENTRIES) {
    return 'high';
  }
  if (foodLogDays >= MEDIUM_CONFIDENCE_FOOD_LOG_DAYS && weightEntries >= MEDIUM_CONFIDENCE_WEIGHT_ENTRIES) {
    return 'medium';
  }
  return 'low';
}

/** A free, MacroFactor-style weekly check-in: estimates real TDEE from the
 * last `ADAPTIVE_WINDOW_DAYS` of weight + food-log data and suggests a
 * calorie-target adjustment, reusing `calculateSignedDailyAdjustment` and
 * `macrosForCalorieTarget` from calorieMath.ts instead of duplicating either
 * formula. Days without a food-log entry are never treated as 0 calories —
 * `intake` is expected to contain one row per day WITH an entry only (see
 * `useDailyTotals`), so the average is over logged days alone. */
export function computeAdaptiveCheckIn(input: AdaptiveCheckInInput): AdaptiveCheckInResult {
  const weights = [...input.weights].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const intake = [...input.intake].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const foodLogDays = intake.length;
  const weightEntries = weights.length;
  const weightSpanDays = weightEntries >= 2 ? daysSinceEpoch(weights[weightEntries - 1]!.date) - daysSinceEpoch(weights[0]!.date) : 0;

  const earliestDate = [weights[0]?.date, intake[0]?.date].filter((date): date is string => Boolean(date)).sort()[0] ?? input.today;
  const windowSpanDays = daysSinceEpoch(input.today) - daysSinceEpoch(earliestDate) + 1;

  const hasEnoughWindow = windowSpanDays >= MIN_WINDOW_DAYS;
  const hasEnoughFoodLogs = foodLogDays >= MIN_FOOD_LOG_DAYS;
  const hasEnoughWeightEntries = weightEntries >= MIN_WEIGHT_ENTRIES && weightSpanDays >= MIN_WEIGHT_SPAN_DAYS;

  if (!hasEnoughWindow || !hasEnoughFoodLogs || !hasEnoughWeightEntries) {
    return {
      status: 'insufficient',
      missing: {
        foodLogDays: Math.max(0, MIN_FOOD_LOG_DAYS - foodLogDays),
        weightEntries: Math.max(0, MIN_WEIGHT_ENTRIES - weightEntries),
      },
    };
  }

  const lowIntakeThreshold = Math.max(LOW_INTAKE_FLOOR_KCAL, input.currentCalorieTarget * LOW_INTAKE_TARGET_RATIO);
  const plausibleIntake = intake.filter((entry) => entry.calories >= lowIntakeThreshold);
  // If every logged day looks suspiciously low, there's nothing more
  // plausible to fall back to — use them all rather than divide by zero.
  const avgIntakeSource = plausibleIntake.length > 0 ? plausibleIntake : intake;
  const avgIntake = avgIntakeSource.reduce((sum, entry) => sum + entry.calories, 0) / avgIntakeSource.length;
  const slopeKgPerDay = weightTrendSlopePerDay(weights);
  const slopeKgPerWeek = slopeKgPerDay * 7;
  const estimatedTdee = avgIntake - slopeKgPerDay * CALORIES_PER_KG;
  const confidence = resolveConfidence(foodLogDays, weightEntries);

  const currentWeightKg = weights[weightEntries - 1]!.weightKg;
  const deltaKg = input.goalWeightKg - currentWeightKg;
  const { signedAdjustment } = calculateSignedDailyAdjustment(deltaKg, input.timeframeWeeks ?? NaN);

  const suggestedTargetRaw = Math.round(estimatedTdee + signedAdjustment);
  const flooredTarget = Math.max(safetyFloorKcal(input.sex), suggestedTargetRaw);
  const suggestedTarget = Math.min(
    input.currentCalorieTarget + MAX_ADJUSTMENT_PER_CHECKIN_KCAL,
    Math.max(input.currentCalorieTarget - MAX_ADJUSTMENT_PER_CHECKIN_KCAL, flooredTarget)
  );

  const deltaFromCurrent = suggestedTarget - input.currentCalorieTarget;

  if (Math.abs(deltaFromCurrent) < ON_TRACK_THRESHOLD_KCAL) {
    return {
      status: 'on-track',
      estimatedTdee: Math.round(estimatedTdee),
      slopeKgPerWeek,
      avgIntake: Math.round(avgIntake),
      confidence,
    };
  }

  return {
    status: 'ok',
    estimatedTdee: Math.round(estimatedTdee),
    suggestedTarget,
    deltaFromCurrent,
    slopeKgPerWeek,
    avgIntake: Math.round(avgIntake),
    confidence,
  };
}

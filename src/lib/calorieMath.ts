export type Sex = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
];

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const CALORIES_PER_KG = 7700;
// Exported — `features/onboarding/pace-zone.ts`'s zone thresholds compare
// against this same cap instead of duplicating the number.
export const MAX_SAFE_PACE_KG_PER_WEEK = 1;
const SAFETY_FLOOR_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

/** The minimum safe daily calorie target for a sex — exported so the weekly
 * adaptive-target re-check (features/adaptive) can apply the same floor
 * without duplicating the table. */
export function safetyFloorKcal(sex: Sex): number {
  return SAFETY_FLOOR_KCAL[sex];
}
// Protein is g/kg of a REFERENCE weight (the lower of current/goal — for a
// cut that's the goal weight, for a bulk it's the current weight; so a heavy
// person's target is never scaled off excess body weight), clamped to a
// %-of-calories range: a flat 1.8 g/kg off
// current weight alone, with no upper bound, let a heavy person's deficit
// plan assign over 40% of calories to protein and starve carbs/fat (e.g.
// 110 kg -> 198 g protein = 44% of a 1817 kcal target). The upper bound
// wins if the two ever conflict (very low calorie target + high reference
// weight) — a higher protein share is the lesser problem of the two.
const PROTEIN_G_PER_KG_REFERENCE = 1.8;
const PROTEIN_G_PER_KG_FLOOR = 1.2;
const PROTEIN_MAX_PERCENT_OF_CALORIES = 0.3;
const FAT_PERCENT_OF_CALORIES = 0.25;

export interface CalorieMathInput {
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  goalWeightKg: number;
  timeframeWeeks: number;
  activityLevel: ActivityLevel;
}

export interface CalorieWarning {
  key: string;
  params?: Record<string, string | number>;
}

export interface CalorieMathResult {
  bmr: number;
  tdee: number;
  dailyCalorieTarget: number;
  dailyProteinG: number;
  dailyCarbsG: number;
  dailyFatG: number;
  paceKgPerWeek: number;
  warnings: CalorieWarning[];
}

export function calculateBmr({ age, sex, heightCm, weightKg }: Pick<CalorieMathInput, 'age' | 'sex' | 'heightCm' | 'weightKg'>): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  return bmr * ACTIVITY_FACTORS[activityLevel];
}

export interface MacrosResult {
  dailyProteinG: number;
  dailyCarbsG: number;
  dailyFatG: number;
  /** True when protein (capped) + fat already meet or exceed the calorie
   * target, leaving nothing for carbs — see `calculateCalorieTargets`'s
   * `calorieMath.warnings.carbsFloored`. */
  carbsFloored: boolean;
}

/** The macro split for a given calorie target and protein reference weight —
 * same protein-clamp/fat-percent/carbs-remainder rule `calculateCalorieTargets`
 * uses, pulled out so the weekly adaptive-target re-check (features/adaptive)
 * can recompute macros for a NEW target without duplicating this logic. */
export function macrosForCalorieTarget(calorieTarget: number, referenceWeightKg: number): MacrosResult {
  const proteinUpperBoundG = (calorieTarget * PROTEIN_MAX_PERCENT_OF_CALORIES) / 4;
  const proteinLowerBoundG = referenceWeightKg * PROTEIN_G_PER_KG_FLOOR;
  const rawProteinG = referenceWeightKg * PROTEIN_G_PER_KG_REFERENCE;
  const dailyProteinG = Math.round(Math.min(Math.max(rawProteinG, proteinLowerBoundG), proteinUpperBoundG));
  const dailyFatG = Math.round((calorieTarget * FAT_PERCENT_OF_CALORIES) / 9);
  const remainingCaloriesForCarbs = calorieTarget - dailyProteinG * 4 - dailyFatG * 9;
  const dailyCarbsG = Math.max(0, Math.round(remainingCaloriesForCarbs / 4));
  return { dailyProteinG, dailyCarbsG, dailyFatG, carbsFloored: remainingCaloriesForCarbs < 0 };
}

export interface SignedDailyAdjustmentResult {
  signedAdjustment: number;
  paceCapped: boolean;
  achievableWeeks?: number;
}

/** The TDEE-vs-target daily calorie adjustment, capped at a safe pace of
 * `MAX_SAFE_PACE_KG_PER_WEEK` kg/week — shared by the initial plan
 * (`calculateCalorieTargets`) and the weekly adaptive re-check
 * (features/adaptive) so both use the exact same pacing rule. When
 * `timeframeWeeks` is missing or not a positive number, there is no
 * requested timeframe to size the adjustment against, so this falls back to
 * direction-only pacing: the sign of `deltaKg`, at the max safe pace. */
export function calculateSignedDailyAdjustment(deltaKg: number, timeframeWeeks: number): SignedDailyAdjustmentResult {
  const maxDailyAdjustment = (MAX_SAFE_PACE_KG_PER_WEEK * CALORIES_PER_KG) / 7;

  if (!Number.isFinite(timeframeWeeks) || timeframeWeeks <= 0) {
    const signedAdjustment = deltaKg === 0 ? 0 : deltaKg < 0 ? -maxDailyAdjustment : maxDailyAdjustment;
    return { signedAdjustment, paceCapped: false };
  }

  const requestedDailyAdjustment = (Math.abs(deltaKg) * CALORIES_PER_KG) / (timeframeWeeks * 7);

  let dailyAdjustment = requestedDailyAdjustment;
  let paceCapped = false;
  let achievableWeeks: number | undefined;
  if (requestedDailyAdjustment > maxDailyAdjustment) {
    dailyAdjustment = maxDailyAdjustment;
    paceCapped = true;
    achievableWeeks = Math.ceil((Math.abs(deltaKg) * CALORIES_PER_KG) / maxDailyAdjustment / 7);
  }

  return { signedAdjustment: deltaKg < 0 ? -dailyAdjustment : dailyAdjustment, paceCapped, achievableWeeks };
}

export function calculateCalorieTargets(input: CalorieMathInput): CalorieMathResult {
  const warnings: CalorieWarning[] = [];

  const bmr = calculateBmr(input);
  const tdee = calculateTdee(bmr, input.activityLevel);

  const deltaKg = input.goalWeightKg - input.weightKg;
  const { signedAdjustment, paceCapped, achievableWeeks } = calculateSignedDailyAdjustment(deltaKg, input.timeframeWeeks);

  if (paceCapped) {
    warnings.push({
      key: 'calorieMath.warnings.paceCapped',
      params: { timeframeWeeks: input.timeframeWeeks, maxPace: MAX_SAFE_PACE_KG_PER_WEEK, achievableWeeks: achievableWeeks ?? 0 },
    });
  }

  let dailyCalorieTarget = Math.round(tdee + signedAdjustment);

  const floor = SAFETY_FLOOR_KCAL[input.sex];
  if (dailyCalorieTarget < floor) {
    warnings.push({
      key: 'calorieMath.warnings.belowSafetyFloor',
      params: { target: dailyCalorieTarget, floor },
    });
    dailyCalorieTarget = floor;
  }

  const paceKgPerWeek = (Math.abs(tdee - dailyCalorieTarget) * 7) / CALORIES_PER_KG;

  const referenceWeightKg = Math.min(input.weightKg, input.goalWeightKg);
  const macros = macrosForCalorieTarget(dailyCalorieTarget, referenceWeightKg);

  if (macros.carbsFloored) {
    warnings.push({ key: 'calorieMath.warnings.carbsFloored' });
  }

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    dailyCalorieTarget,
    dailyProteinG: macros.dailyProteinG,
    dailyCarbsG: macros.dailyCarbsG,
    dailyFatG: macros.dailyFatG,
    paceKgPerWeek,
    warnings,
  };
}

export interface EstimateCaloriesInput {
  met: number;
  weightKg: number;
  durationMin: number;
}

/**
 * kcal = (MET - 1) x weight_kg x hours.
 *
 * Deliberately MET - 1, not the raw MET: a person's daily_calorie_target
 * (set in onboarding/profile) is already built on top of their resting
 * metabolic rate, so MET-1 ("activity above resting") is what should be
 * added on top of that target without double-counting the energy they'd
 * have burned at rest anyway (see effectiveCalorieTarget's own comment in
 * activity-settings.ts for the other half of this reasoning).
 *
 * Rounds ONCE, at the very end. Never negative — a MET <= 1 (there isn't
 * one in the catalog, but a future/unknown entry could have one) or a
 * non-finite/negative input must still produce 0, not a negative calorie
 * count.
 */
export function estimateCalories({ met, weightKg, durationMin }: EstimateCaloriesInput): number {
  if (!Number.isFinite(met) || !Number.isFinite(weightKg) || !Number.isFinite(durationMin)) {
    return 0;
  }
  const hours = durationMin / 60;
  const raw = (met - 1) * weightKg * hours;
  return Math.max(0, Math.round(raw));
}

export function isValidDuration(durationMin: number): boolean {
  return Number.isInteger(durationMin) && durationMin >= 1 && durationMin <= 1440;
}

export function isValidCalories(caloriesBurned: number): boolean {
  return Number.isInteger(caloriesBurned) && caloriesBurned >= 0 && caloriesBurned <= 10000;
}

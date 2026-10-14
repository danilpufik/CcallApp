export function getDefaultWaterGoalMl(weightKg: number): number {
  const raw = weightKg * 33;
  const roundedTo50 = Math.round(raw / 50) * 50;
  return Math.min(4000, Math.max(1500, roundedTo50));
}

export function getWaterGoalMl(profile: { water_goal_ml?: number | null; weight_kg: number }): number {
  return profile.water_goal_ml ?? getDefaultWaterGoalMl(profile.weight_kg);
}

// Stored and sent to the server as ml always; imperial amounts are rounded
// US fl oz (8/16), not a conversion of the metric 250/500 values.
export const WATER_QUICK_ADD_METRIC_ML: readonly number[] = [250, 500];
export const WATER_QUICK_ADD_IMPERIAL_FL_OZ: readonly number[] = [8, 16];

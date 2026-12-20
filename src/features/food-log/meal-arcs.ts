import type { MealType } from './use-today-food-logs';

/** Sums to 1 — each meal's fixed share of the half-circle's drawable angle
 * (after gaps), left to right: breakfast → lunch → dinner → snack. */
export const MEAL_SHARES: Record<MealType, number> = {
  breakfast: 0.3,
  lunch: 0.35,
  dinner: 0.25,
  snack: 0.1,
};

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export interface MealArc {
  meal: MealType;
  /** Rounded to whole kcal; the 4 values always sum to exactly `target`
   * (any rounding remainder goes to the last arc, snack). */
  plannedKcal: number;
  eatenKcal: number;
  /** `clamp(eaten / planned, 0, 1)` — exceeding the plan never overflows
   * past 1 (the arc just reads "full"; it doesn't borrow room from the next
   * meal's arc). */
  fillFraction: number;
  /** This meal's slot along the half-circle, in the same unit as `gapRad`:
   * 0 at the left end (9 o'clock) up to π at the right end (3 o'clock). The
   * component converts to a real drawing angle (`Math.PI - t`) itself. */
  trackStart: number;
  trackEnd: number;
  /** Where the filled portion ends within [trackStart, trackEnd] —
   * `trackStart + (trackEnd - trackStart) * fillFraction`. */
  fillEnd: number;
}

function safeFinite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/** Pure half-circle geometry for the "Сьогодні" calorie gauge's 4 per-meal
 * arcs. `target <= 0` (or non-finite) means no plan to divide — the screen
 * already has its own "no target set" empty state, so this just returns
 * `[]` rather than inventing degenerate angles. */
export function computeMealArcs({
  caloriesByMeal,
  target,
  gapRad,
}: {
  caloriesByMeal: Record<MealType, number>;
  target: number;
  gapRad: number;
}): MealArc[] {
  const safeTarget = safeFinite(target);
  if (safeTarget <= 0) {
    return [];
  }
  const safeGap = Math.max(0, safeFinite(gapRad));

  const rawPlanned = MEAL_ORDER.map((meal) => MEAL_SHARES[meal] * safeTarget);
  const roundedPlanned = rawPlanned.map(Math.round);
  const roundedSum = roundedPlanned.reduce((sum, value) => sum + value, 0);
  roundedPlanned[roundedPlanned.length - 1]! += safeTarget - roundedSum;

  const totalGap = safeGap * (MEAL_ORDER.length - 1);
  const available = Math.max(0, Math.PI - totalGap);

  let cursor = 0;
  return MEAL_ORDER.map((meal, index) => {
    const planned = roundedPlanned[index]!;
    const eaten = Math.max(0, safeFinite(caloriesByMeal[meal]));
    const fillFraction = planned > 0 ? Math.max(0, Math.min(1, eaten / planned)) : eaten > 0 ? 1 : 0;

    const span = MEAL_SHARES[meal] * available;
    const trackStart = cursor;
    const trackEnd = cursor + span;
    cursor = trackEnd + safeGap;

    return {
      meal,
      plannedKcal: planned,
      eatenKcal: eaten,
      fillFraction,
      trackStart,
      trackEnd,
      fillEnd: trackStart + (trackEnd - trackStart) * fillFraction,
    };
  });
}

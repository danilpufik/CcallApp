import type { MealType } from './use-today-food-logs';

/** Picks a sensible default meal-type tab based on the hour of day — used
 * when food-search.tsx opens with no mealType param at all (not opened
 * from a specific meal section's "add" link). An out-of-range hour (there
 * isn't one from `Date#getHours()`, but this stays total rather than
 * throwing) falls back to 'snack'. */
export function defaultMealTypeForHour(hour: number): MealType {
  if (hour >= 0 && hour < 11) {
    return 'breakfast';
  }
  if (hour >= 11 && hour <= 15) {
    return 'lunch';
  }
  if (hour >= 16 && hour <= 20) {
    return 'dinner';
  }
  return 'snack';
}

import { perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import type { Recipe } from '@/features/recipes/recipe-types';

import type { MealPlanEntry } from './plan-types';

export interface PlanDayTotal {
  date: string;
  /** `null` when nothing is planned for this day (the pill shows "+"
   * instead of a number) — 0 is a real (if odd) planned total, not "empty". */
  calories: number | null;
}

/** Per-day calorie totals for the meal-plan pill strip, computed purely
 * from already-fetched plan entries + recipes (no new query, no new
 * table) — an entry whose recipe no longer exists is skipped rather than
 * thrown on, since a deleted recipe shouldn't crash the whole strip. */
export function computePlanDayTotals(dates: readonly string[], entries: readonly MealPlanEntry[], recipes: readonly Recipe[]): PlanDayTotal[] {
  const recipesById = new Map(recipes.map((recipe) => [recipe.id, recipe]));

  return dates.map((date) => {
    const dayEntries = entries.filter((entry) => entry.date === date);
    if (dayEntries.length === 0) {
      return { date, calories: null };
    }
    const total = dayEntries.reduce((sum, entry) => {
      const recipe = recipesById.get(entry.recipe_id);
      if (!recipe || recipe.servings <= 0) {
        return sum;
      }
      const perServingNutrition = perServing(recipeTotals(recipe.ingredients), recipe.servings);
      return sum + perServingNutrition.calories * entry.servings;
    }, 0);
    return { date, calories: Math.round(total) };
  });
}

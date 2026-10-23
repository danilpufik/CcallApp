import { perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import type { Nutrition, Recipe } from '@/features/recipes/recipe-types';
import type { MealType } from '@/features/food-log/use-today-food-logs';

import type { MealPlanEntry } from './plan-types';

const ZERO: Nutrition = { calories: 0, protein: 0, carbs: 0, fat: 0 };

function add(a: Nutrition, b: Nutrition): Nutrition {
  return { calories: a.calories + b.calories, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat };
}

/** Un-rounded nutrition for one plan entry: recipe's per-serving values
 * (from F2a's recipeTotals/perServing) scaled by the entry's own servings. */
export function entryNutrition(entry: MealPlanEntry, recipe: Recipe): Nutrition {
  const perServingValues = perServing(recipeTotals(recipe.ingredients), recipe.servings);
  return {
    calories: perServingValues.calories * entry.servings,
    protein: perServingValues.protein * entry.servings,
    carbs: perServingValues.carbs * entry.servings,
    fat: perServingValues.fat * entry.servings,
  };
}

/**
 * Sums nutrition across entries. An entry whose recipe isn't in
 * recipesById (not yet loaded, or deleted) is silently skipped rather than
 * thrown on — the UI shows "Recipe unavailable" for that row separately
 * (see meal-plan.tsx) without this total blowing up.
 */
export function dayTotals(entries: MealPlanEntry[], recipesById: Map<string, Recipe>): Nutrition {
  return entries.reduce((acc, entry) => {
    const recipe = recipesById.get(entry.recipe_id);
    return recipe ? add(acc, entryNutrition(entry, recipe)) : acc;
  }, ZERO);
}

export function mealTotals(entries: MealPlanEntry[], mealType: MealType, recipesById: Map<string, Recipe>): Nutrition {
  return dayTotals(entries.filter((entry) => entry.meal_type === mealType), recipesById);
}

import type { Nutrition, RecipeIngredient } from './recipe-types';

const ZERO: Nutrition = { calories: 0, protein: 0, carbs: 0, fat: 0 };

function add(a: Nutrition, b: Nutrition): Nutrition {
  return {
    calories: a.calories + b.calories,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
  };
}

function scale(n: Nutrition, factor: number): Nutrition {
  return {
    calories: n.calories * factor,
    protein: n.protein * factor,
    carbs: n.carbs * factor,
    fat: n.fat * factor,
  };
}

/** Un-rounded nutrition contributed by a single ingredient line. */
export function ingredientNutrition(ingredient: RecipeIngredient): Nutrition {
  if (ingredient.unit === 'g') {
    return scale(ingredient.per100g, ingredient.grams / 100);
  }
  return scale(ingredient.perPiece, ingredient.pieces);
}

/** Sum across all ingredients — no intermediate rounding. */
export function recipeTotals(ingredients: RecipeIngredient[]): Nutrition {
  return ingredients.reduce((acc, ingredient) => add(acc, ingredientNutrition(ingredient)), ZERO);
}

/** Totals divided by the number of servings — still un-rounded. */
export function perServing(totals: Nutrition, servings: number): Nutrition {
  return scale(totals, 1 / servings);
}

/**
 * Converts a per-serving nutrition value into whole numbers suitable for
 * food_logs (which stores integer calories/grams) for the given number of
 * portions. Rounds ONCE, at the very end — never round totals/perServing
 * before this, or repeated rounding drifts the final numbers.
 */
export function portionForLog(
  perServingValues: Nutrition,
  portions: number
): { calories: number; protein: number; carbs: number; fat: number } {
  const scaled = scale(perServingValues, portions);
  return {
    calories: Math.round(scaled.calories),
    protein: Math.round(scaled.protein),
    carbs: Math.round(scaled.carbs),
    fat: Math.round(scaled.fat),
  };
}

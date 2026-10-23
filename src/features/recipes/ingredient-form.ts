import { roundTo1 } from '@/features/saved-foods/saved-food-match';

import type { Nutrition, RecipeIngredient } from './recipe-types';
import { RECIPE_LIMITS } from './recipe-types';

export interface Per100gInput {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export type IngredientQuantity = { unit: 'g'; grams: number } | { unit: 'piece'; pieces: number; pieceWeightG: number };

export function isValidIngredientName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= RECIPE_LIMITS.NAME_MAX_LENGTH;
}

/**
 * Names arrive from outside (Open Food Facts product names, old food-log
 * entries) and can exceed the 80-char ingredient limit. An over-long name
 * would otherwise make the ingredient unsaveable (or, worse, saved and then
 * silently dropped by parseRecipeIngredients on the next read), so it is
 * trimmed and truncated up front.
 */
export function normalizeIngredientName(raw: string | undefined | null): string {
  return (raw ?? '').trim().slice(0, RECIPE_LIMITS.NAME_MAX_LENGTH).trim();
}

export function isValidGrams(grams: number): boolean {
  return Number.isFinite(grams) && grams >= RECIPE_LIMITS.MIN_GRAMS && grams <= RECIPE_LIMITS.MAX_GRAMS;
}

export function isValidPieces(pieces: number): boolean {
  if (!Number.isFinite(pieces) || pieces < RECIPE_LIMITS.MIN_PIECES || pieces > RECIPE_LIMITS.MAX_PIECES) {
    return false;
  }
  const steps = pieces / RECIPE_LIMITS.PIECE_STEP;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}

export function isValidPieceWeight(pieceWeightG: number): boolean {
  return (
    Number.isFinite(pieceWeightG) &&
    pieceWeightG >= RECIPE_LIMITS.MIN_PIECE_WEIGHT_G &&
    pieceWeightG <= RECIPE_LIMITS.MAX_PIECE_WEIGHT_G
  );
}

export function isValidPer100gInput(per100g: Per100gInput): boolean {
  return (
    per100g.calories >= 0 &&
    per100g.calories <= RECIPE_LIMITS.MAX_CALORIES_PER_100G &&
    per100g.protein >= 0 &&
    per100g.protein <= RECIPE_LIMITS.MAX_MACRO_PER_100G &&
    per100g.carbs >= 0 &&
    per100g.carbs <= RECIPE_LIMITS.MAX_MACRO_PER_100G &&
    per100g.fat >= 0 &&
    per100g.fat <= RECIPE_LIMITS.MAX_MACRO_PER_100G
  );
}

function roundNutrition(n: Nutrition): Nutrition {
  return { calories: roundTo1(n.calories), protein: roundTo1(n.protein), carbs: roundTo1(n.carbs), fat: roundTo1(n.fat) };
}

/**
 * Builds an ingredient from a per-100g source (OFF product, a saved food, or
 * values entered manually — all three share the same "per 100g" shape).
 * For a 'piece' quantity, the per-piece nutrition is computed ONCE here
 * (per100g × pieceWeightG / 100) and the result is what gets stored — not a
 * live reference, so a later edit to the source product never changes this
 * recipe (see recipe-types.ts's RecipeIngredient doc comment).
 */
export function buildIngredientFromPer100g(
  id: string,
  name: string,
  per100g: Per100gInput,
  quantity: IngredientQuantity
): RecipeIngredient {
  const roundedPer100g = roundNutrition(per100g);
  if (quantity.unit === 'g') {
    return { id, name, unit: 'g', grams: quantity.grams, per100g: roundedPer100g };
  }
  const factor = quantity.pieceWeightG / 100;
  return {
    id,
    name,
    unit: 'piece',
    pieces: quantity.pieces,
    pieceWeightG: quantity.pieceWeightG,
    perPiece: roundNutrition({
      calories: roundedPer100g.calories * factor,
      protein: roundedPer100g.protein * factor,
      carbs: roundedPer100g.carbs * factor,
      fat: roundedPer100g.fat * factor,
    }),
  };
}

/**
 * Builds an ingredient from a "Недавні" food-log entry: those only carry the
 * absolute amount that was actually eaten (no per-100g basis to scale from),
 * so it's stored as exactly one "piece" equal to that recorded portion —
 * pieceWeightG is null (there's no known per-gram weight), and the UI never
 * offers a unit choice for this source (see recipe-ingredient.tsx).
 */
export function buildIngredientFromRecentEntry(
  id: string,
  name: string,
  entry: { calories: number; protein_g: number; carbs_g: number; fat_g: number }
): RecipeIngredient {
  return {
    id,
    name,
    unit: 'piece',
    pieces: 1,
    pieceWeightG: null,
    perPiece: { calories: entry.calories, protein: entry.protein_g, carbs: entry.carbs_g, fat: entry.fat_g },
  };
}

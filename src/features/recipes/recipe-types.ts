// Pure types + strict parsing only — no supabase/native import, so this
// stays trivially unit-testable (mirrors reminder-settings.ts's shape).

export interface Nutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

// A snapshot of nutrition values taken at the moment the ingredient was
// added — never a live reference to saved_foods/OFF, so editing "Мої
// продукти" later never changes an already-saved recipe (see task point on
// ingredient sources).
export type RecipeIngredient =
  | { id: string; name: string; unit: 'g'; grams: number; per100g: Nutrition }
  | { id: string; name: string; unit: 'piece'; pieces: number; perPiece: Nutrition; pieceWeightG: number | null };

export interface Recipe {
  id: string;
  user_id: string;
  name: string;
  servings: number;
  notes: string | null;
  ingredients: RecipeIngredient[];
  created_at: string;
  updated_at: string;
}

const NAME_MAX_LENGTH = 80;
const MAX_INGREDIENTS = 50;
const MIN_GRAMS = 1;
const MAX_GRAMS = 5000;
const MIN_PIECES = 0.25;
const MAX_PIECES = 100;
const PIECE_STEP = 0.25;
const MIN_PIECE_WEIGHT_G = 1;
const MAX_PIECE_WEIGHT_G = 2000;
const MAX_CALORIES_PER_100G = 900;
const MAX_MACRO_PER_100G = 100;
// Not a business rule like the per-100g bounds above — just a sanity ceiling
// so obviously corrupted data (e.g. a garbled float) can't silently inflate
// a recipe's totals. A legitimate per-piece amount (a whole dish) can easily
// exceed the per-100g bounds, so it isn't clamped to them.
const MAX_PIECE_NUTRIENT = 100000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length >= 1 && value.trim().length <= NAME_MAX_LENGTH;
}

function isInRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

function isValidPer100g(value: unknown): value is Nutrition {
  if (!isRecord(value)) {
    return false;
  }
  const { calories, protein, carbs, fat } = value;
  return (
    isFiniteNumber(calories) &&
    isInRange(calories, 0, MAX_CALORIES_PER_100G) &&
    isFiniteNumber(protein) &&
    isInRange(protein, 0, MAX_MACRO_PER_100G) &&
    isFiniteNumber(carbs) &&
    isInRange(carbs, 0, MAX_MACRO_PER_100G) &&
    isFiniteNumber(fat) &&
    isInRange(fat, 0, MAX_MACRO_PER_100G)
  );
}

function isValidPerPiece(value: unknown): value is Nutrition {
  if (!isRecord(value)) {
    return false;
  }
  const { calories, protein, carbs, fat } = value;
  return (
    isFiniteNumber(calories) &&
    isInRange(calories, 0, MAX_PIECE_NUTRIENT) &&
    isFiniteNumber(protein) &&
    isInRange(protein, 0, MAX_PIECE_NUTRIENT) &&
    isFiniteNumber(carbs) &&
    isInRange(carbs, 0, MAX_PIECE_NUTRIENT) &&
    isFiniteNumber(fat) &&
    isInRange(fat, 0, MAX_PIECE_NUTRIENT)
  );
}

// Tolerant to float drift (0.25 steps don't always land exactly on a float).
function isValidPiecesStep(value: number): boolean {
  const steps = value / PIECE_STEP;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}

function parseIngredient(raw: unknown): RecipeIngredient | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { id, name, unit } = raw;
  if (typeof id !== 'string' || id.length === 0 || !isValidName(name)) {
    return null;
  }
  if (unit === 'g') {
    const { grams, per100g } = raw;
    if (isFiniteNumber(grams) && isInRange(grams, MIN_GRAMS, MAX_GRAMS) && isValidPer100g(per100g)) {
      return { id, name, unit: 'g', grams, per100g };
    }
    return null;
  }
  if (unit === 'piece') {
    const { pieces, perPiece, pieceWeightG } = raw;
    const validPieceWeight =
      pieceWeightG === null ||
      (isFiniteNumber(pieceWeightG) && isInRange(pieceWeightG, MIN_PIECE_WEIGHT_G, MAX_PIECE_WEIGHT_G));
    if (
      isFiniteNumber(pieces) &&
      isInRange(pieces, MIN_PIECES, MAX_PIECES) &&
      isValidPiecesStep(pieces) &&
      isValidPerPiece(perPiece) &&
      validPieceWeight
    ) {
      return { id, name, unit: 'piece', pieces, perPiece, pieceWeightG: pieceWeightG ?? null };
    }
    return null;
  }
  return null;
}

/**
 * Strict parser for the jsonb `ingredients` column: a corrupt/invalid
 * element is DROPPED, not allowed to crash the whole recipe list — the rest
 * of an otherwise-valid array survives. Caps at MAX_INGREDIENTS even if the
 * stored array (somehow) exceeds it.
 */
export function parseRecipeIngredients(raw: unknown): RecipeIngredient[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const parsed: RecipeIngredient[] = [];
  for (const item of raw) {
    const ingredient = parseIngredient(item);
    if (ingredient) {
      parsed.push(ingredient);
    }
    if (parsed.length >= MAX_INGREDIENTS) {
      break;
    }
  }
  return parsed;
}

/**
 * Parses one row read back from `recipes` (already JSON-decoded by
 * supabase-js — `ingredients` arrives as a plain array/object, never a raw
 * string). Returns null for a row too malformed to show at all (missing
 * id/user_id/name), so the list screen can filter it out instead of
 * crashing — see use-recipes.ts.
 */
export function parseRecipeRow(raw: unknown): Recipe | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { id, user_id, name, servings, notes, created_at, updated_at, ingredients } = raw;
  if (
    typeof id !== 'string' ||
    typeof user_id !== 'string' ||
    typeof name !== 'string' ||
    typeof created_at !== 'string' ||
    typeof updated_at !== 'string'
  ) {
    return null;
  }
  const validServings = isFiniteNumber(servings) && Number.isInteger(servings) && servings >= 1 && servings <= 50;
  return {
    id,
    user_id,
    name,
    servings: validServings ? servings : 1,
    notes: typeof notes === 'string' ? notes : null,
    ingredients: parseRecipeIngredients(ingredients),
    created_at,
    updated_at,
  };
}

export const RECIPE_LIMITS = {
  NAME_MAX_LENGTH,
  MAX_INGREDIENTS,
  MIN_GRAMS,
  MAX_GRAMS,
  MIN_PIECES,
  MAX_PIECES,
  PIECE_STEP,
  MIN_PIECE_WEIGHT_G,
  MAX_PIECE_WEIGHT_G,
  MAX_CALORIES_PER_100G,
  MAX_MACRO_PER_100G,
} as const;

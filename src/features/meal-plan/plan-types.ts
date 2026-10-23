import type { MealType } from '@/features/food-log/use-today-food-logs';

export interface MealPlanEntry {
  id: string;
  user_id: string;
  recipe_id: string;
  date: string; // YYYY-MM-DD
  meal_type: MealType;
  servings: number;
  created_at: string;
}

const MIN_SERVINGS = 0.5;
const MAX_SERVINGS = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidMealType(value: unknown): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snack';
}

/**
 * Strict — unlike recipe-types.ts's per-field fallback, a corrupt plan
 * entry has no sensible default to fall back to (there's no "default day"
 * or "default meal" to guess), so the whole row is dropped instead.
 * `servings` is coerced from string first: PostgREST can return a numeric
 * column as a JSON string rather than a number.
 */
export function parseMealPlanRow(raw: unknown): MealPlanEntry | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { id, user_id, recipe_id, date, meal_type, servings, created_at } = raw;
  const numServings = typeof servings === 'string' ? Number(servings) : servings;
  if (
    typeof id !== 'string' ||
    typeof user_id !== 'string' ||
    typeof recipe_id !== 'string' ||
    typeof created_at !== 'string' ||
    !isValidDate(date) ||
    !isValidMealType(meal_type) ||
    typeof numServings !== 'number' ||
    !Number.isFinite(numServings) ||
    numServings < MIN_SERVINGS ||
    numServings > MAX_SERVINGS
  ) {
    return null;
  }
  return { id, user_id, recipe_id, date, meal_type, servings: numServings, created_at };
}

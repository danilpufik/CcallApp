import { parseNonNegativeDecimal1 } from '@/lib/parsers';

const MAX_CALORIES_PER_100G = 2000;
const MAX_MACRO_PER_100G = 1000;

export function isValidFoodName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 200;
}

// Matches saved_foods.calories_per_100g's check (>= 0 and <= 2000).
export function parseCaloriesPer100g(text: string): number | null {
  const value = parseNonNegativeDecimal1(text);
  return value !== null && value <= MAX_CALORIES_PER_100G ? value : null;
}

// Matches saved_foods.{protein,carbs,fat}_per_100g's check (>= 0 and <= 1000).
export function parseMacroPer100g(text: string): number | null {
  const value = parseNonNegativeDecimal1(text);
  return value !== null && value <= MAX_MACRO_PER_100G ? value : null;
}

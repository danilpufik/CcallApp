import { roundTo1 } from '@/features/saved-foods/saved-food-match';

export interface FoodLogMacros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/**
 * Parses a "portions" multiplier for recalculating an already-logged
 * entry's macros — relative to the entry exactly as originally logged
 * (`1` = unchanged). Empty, non-numeric, zero or negative all parse to
 * `null`: there's no sensible scaled entry to save in any of those cases.
 */
export function parsePortions(text: string): number | null {
  const normalized = text.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const value = parseFloat(normalized);
  return value > 0 ? value : null;
}

/**
 * Scales a logged entry's macros by `portions`. Calories round to the
 * nearest whole number (as everywhere else this app shows them);
 * protein/carbs/fat round to 1 decimal (this app's `numeric(x,1)` macro
 * columns).
 */
export function scaleFoodLogMacros(original: FoodLogMacros, portions: number): FoodLogMacros {
  return {
    calories: Math.round(original.calories * portions),
    protein: roundTo1(original.protein * portions),
    carbs: roundTo1(original.carbs * portions),
    fat: roundTo1(original.fat * portions),
  };
}

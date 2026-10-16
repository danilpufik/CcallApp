import type { FoodLog, NewFoodLog } from './use-today-food-logs';

// Pure — exported for unit testing. Preserves input order (the caller
// passes entries already ascending by created_at) and strips every
// day/id-specific field, since each copy becomes its own brand-new entry.
export function mapEntriesForCopy(entries: FoodLog[], limit: number): NewFoodLog[] {
  return entries.slice(0, limit).map((entry) => ({
    meal_type: entry.meal_type,
    name: entry.name,
    calories: entry.calories,
    protein_g: entry.protein_g,
    carbs_g: entry.carbs_g,
    fat_g: entry.fat_g,
  }));
}

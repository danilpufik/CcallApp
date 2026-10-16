import type { FoodLog } from './use-today-food-logs';

// Pure — exported for unit testing. `logs` is assumed already sorted newest
// first (the query orders by created_at desc), so "first occurrence of a key
// wins" is the same as "keep the newest entry for that key".
export function dedupeRecentFoods(logs: FoodLog[], limit: number): FoodLog[] {
  const seen = new Set<string>();
  const result: FoodLog[] = [];
  for (const log of logs) {
    const key = `${log.name.trim().toLowerCase()}|${log.calories}|${log.protein_g}|${log.carbs_g}|${log.fat_g}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(log);
    if (result.length >= limit) {
      break;
    }
  }
  return result;
}

import type { SavedFood } from './use-saved-foods';

// saved_foods stores numeric(x,1): round before saving and before comparing,
// otherwise OFF's long decimals (52.3333) never equal the stored 52.3.
export function roundTo1(value: number): number {
  return Math.round(value * 10) / 10;
}

export interface Per100gValues {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

// The star button on add-food-log.tsx can only save a complete set of
// per-100g macros — saved_foods' four nutrient columns are all NOT NULL, so
// a partially-known OFF product (missing e.g. protein) can't be saved as-is.
export function canSaveToMyFoods(per100g: Per100gValues | null): boolean {
  return (
    per100g !== null &&
    per100g.calories !== null &&
    per100g.protein !== null &&
    per100g.carbs !== null &&
    per100g.fat !== null
  );
}

// Matches by barcode first (the more reliable identity for a packaged
// product); falls back to name + exact per-100g values for barcode-less
// products (manual OFF search hits, or a custom food re-entered by hand).
// Returns the matching record itself — not just a boolean — so the caller
// (the star button's "unsave" toggle) knows which row's id to delete.
export function findSavedFoodMatch(
  savedFoods: SavedFood[],
  barcode: string | null,
  name: string,
  per100g: Per100gValues
): SavedFood | null {
  if (barcode) {
    const byBarcode = savedFoods.find((food) => food.barcode === barcode);
    if (byBarcode) {
      return byBarcode;
    }
  }
  const normalizedName = name.trim().toLowerCase();
  const byNameAndValues = savedFoods.find(
    (food) =>
      food.name.trim().toLowerCase() === normalizedName &&
      food.calories_per_100g === roundTo1(per100g.calories ?? NaN) &&
      food.protein_per_100g === roundTo1(per100g.protein ?? NaN) &&
      food.carbs_per_100g === roundTo1(per100g.carbs ?? NaN) &&
      food.fat_per_100g === roundTo1(per100g.fat ?? NaN)
  );
  return byNameAndValues ?? null;
}

export function isAlreadySaved(
  savedFoods: SavedFood[],
  barcode: string | null,
  name: string,
  per100g: Per100gValues
): boolean {
  return findSavedFoodMatch(savedFoods, barcode, name, per100g) !== null;
}

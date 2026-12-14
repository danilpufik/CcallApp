/** Quick-pick chips for the "has a per-100g reference" add-food-log flow —
 * the handful of amounts a user reaches for most often. */
export const QUANTITY_PRESETS_G = [50, 100, 150, 200, 250] as const;

/** Whether the quantity field's current text matches a given preset — used
 * to highlight the matching chip. Mirrors add-food-log's own comma/decimal
 * parsing so "100" and "100,0" both match the 100 g chip. */
export function matchesQuantityPreset(quantityText: string, preset: number): boolean {
  const parsed = parseFloat(quantityText.replace(',', '.'));
  return Number.isFinite(parsed) && parsed === preset;
}

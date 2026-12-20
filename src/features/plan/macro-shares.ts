export type MacroKcalShares = {
  protein: number;
  carbs: number;
  fat: number;
};

/** Each macro's share of total calories (protein/carbs at 4 kcal/g, fat at
 * 9 kcal/g), summing to 1 — sizes the stacked macro bar's three `flex`
 * segments. Negative/non-finite grams read as 0 rather than throwing; an
 * all-zero total (e.g. the plan hasn't loaded yet) falls back to equal
 * thirds so the bar never collapses to nothing. */
export function macroKcalShares(proteinG: number, carbsG: number, fatG: number): MacroKcalShares {
  const proteinKcal = toNonNegativeKcal(proteinG, 4);
  const carbsKcal = toNonNegativeKcal(carbsG, 4);
  const fatKcal = toNonNegativeKcal(fatG, 9);
  const total = proteinKcal + carbsKcal + fatKcal;

  if (total <= 0) {
    return { protein: 1 / 3, carbs: 1 / 3, fat: 1 / 3 };
  }
  return { protein: proteinKcal / total, carbs: carbsKcal / total, fat: fatKcal / total };
}

function toNonNegativeKcal(grams: number, kcalPerGram: number): number {
  return Number.isFinite(grams) ? Math.max(0, grams) * kcalPerGram : 0;
}

/** Days are only ever present in `entries` when they have at least one food
 * log (see `useDailyTotals`'s own contract) — so `averageCalories` is
 * already "average over days WITH records", never zero-filled, and an empty
 * input means "no data", not "zero calories". */
export interface MonthStats {
  daysWithRecords: number;
  averageCalories: number | null;
}

export function computeMonthStats(entries: { calories: number }[]): MonthStats {
  const daysWithRecords = entries.length;
  if (daysWithRecords === 0) {
    return { daysWithRecords: 0, averageCalories: null };
  }
  const total = entries.reduce((sum, entry) => sum + entry.calories, 0);
  return { daysWithRecords, averageCalories: total / daysWithRecords };
}

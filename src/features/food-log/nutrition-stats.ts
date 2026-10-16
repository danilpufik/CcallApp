import { bucketSeries } from './bucket-series';

export interface DailyTotal {
  date: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  entries: number;
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function averageCalories(totals: DailyTotal[]): number {
  return average(totals.map((t) => t.calories));
}

export function averageMacro(totals: DailyTotal[], key: 'protein_g' | 'carbs_g' | 'fat_g'): number {
  return average(totals.map((t) => t[key]));
}

export interface MacroTrendPoint {
  key: string;
  protein: number;
  carbs: number;
  fat: number;
}

// Buckets each macro's series independently (same periodDays, so each run
// groups by the exact same calendar keys — day/week/month) and zips them
// back together by index for the macro trend chart.
export function bucketMacroTrend(totals: DailyTotal[], periodDays: number): MacroTrendPoint[] {
  const proteinBuckets = bucketSeries(totals.map((t) => ({ date: t.date, value: t.protein_g })), periodDays);
  const carbsBuckets = bucketSeries(totals.map((t) => ({ date: t.date, value: t.carbs_g })), periodDays);
  const fatBuckets = bucketSeries(totals.map((t) => ({ date: t.date, value: t.fat_g })), periodDays);
  return proteinBuckets.map((bucket, index) => ({
    key: bucket.key,
    protein: bucket.value,
    carbs: carbsBuckets[index]?.value ?? 0,
    fat: fatBuckets[index]?.value ?? 0,
  }));
}

// Counts days within +/-10% of the calorie target (inclusive at both
// boundaries). A target of 0 (no plan set) can't have an "on target" day.
export function daysOnTargetCount(totals: DailyTotal[], target: number, tolerancePercent = 10): number {
  if (target <= 0) {
    return 0;
  }
  const tolerance = tolerancePercent / 100;
  const lower = target * (1 - tolerance);
  const upper = target * (1 + tolerance);
  return totals.filter((t) => t.calories >= lower && t.calories <= upper).length;
}

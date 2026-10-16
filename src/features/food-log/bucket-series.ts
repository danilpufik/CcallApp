export interface SeriesPoint {
  date: string; // YYYY-MM-DD, local
  value: number;
}

export interface BucketedPoint {
  // Stable sort/match key: the bucket's representative date (a day for
  // daily buckets, that week's Monday for weekly, 'YYYY-MM' for monthly).
  key: string;
  // Average of `value` over the days that actually had data in this bucket
  // — days with no data are gaps, never zeros (see module comment below).
  value: number;
}

function parseLocalDate(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// The Monday that starts dateString's calendar week, as a date string — real
// Date arithmetic (not string slicing), so it's correct across month/year
// boundaries (e.g. a week spanning Dec 29 - Jan 4).
function weekKey(dateString: string): string {
  const date = parseLocalDate(dateString);
  const dayOfWeek = date.getDay(); // 0 = Sunday .. 6 = Saturday
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  date.setDate(date.getDate() + diffToMonday);
  return formatLocalDate(date);
}

function monthKey(dateString: string): string {
  return dateString.slice(0, 7); // 'YYYY-MM'
}

/**
 * Groups a sparse series (one point per day THAT HAS DATA — never a
 * zero-filled gap for missing days) into chart-ready buckets, sized by the
 * selected period: 7/30 days -> one bucket per day (pass-through); 90 days
 * -> one bucket per calendar week (Monday-start); 365 days -> one bucket per
 * calendar month (<=12 columns, well under the ~52-column guidance). A
 * bucket's value is the average of only the days with data inside it —
 * days without data are gaps and are never counted as 0, matching how the
 * underlying `daily_nutrition_totals` RPC only returns days with entries.
 */
export function bucketSeries(points: SeriesPoint[], periodDays: number): BucketedPoint[] {
  if (points.length === 0) {
    return [];
  }

  const sorted = [...points].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  if (periodDays <= 30) {
    return sorted.map((point) => ({ key: point.date, value: point.value }));
  }

  const keyFn = periodDays <= 90 ? weekKey : monthKey;
  const groups = new Map<string, { sum: number; count: number }>();
  for (const point of sorted) {
    const key = keyFn(point.date);
    const existing = groups.get(key);
    if (existing) {
      existing.sum += point.value;
      existing.count += 1;
    } else {
      groups.set(key, { sum: point.value, count: 1 });
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, { sum, count }]) => ({ key, value: sum / count }));
}

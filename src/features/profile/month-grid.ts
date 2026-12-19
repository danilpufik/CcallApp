import { addDays } from '@/lib/date';

export type MonthGridCellStatus = 'logged' | 'empty';

export interface MonthGridCell {
  date: string;
  status: MonthGridCellStatus;
}

/** The last `days` calendar days ending at (and including) `today`, oldest
 * first — same rolling window `useDailyTotals`/`computeMonthStats` already
 * use, just turned into a per-day grid instead of a single count. Reuses
 * the caller's already-fetched logged dates; no new query. */
export function buildMonthGrid(loggedDates: readonly string[], today: string, days = 30): MonthGridCell[] {
  const loggedSet = new Set(loggedDates);
  const cells: MonthGridCell[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    cells.push({ date, status: loggedSet.has(date) ? 'logged' : 'empty' });
  }
  return cells;
}

import { addDays } from '@/lib/date';

/**
 * Counts consecutive days (ending at `today` or, if today has no record
 * yet, at yesterday) with at least one food log entry. `dates` is the list
 * of distinct dates (YYYY-MM-DD) that have at least one entry — order
 * doesn't matter, duplicates are harmless (deduped via Set).
 *
 * Not resetting to 0 just because today is still empty matters: a user who
 * logs breakfast every morning would otherwise see their streak drop to 0
 * every single day between midnight and their first entry.
 */
export function computeStreak(dates: string[], today: string): number {
  const dateSet = new Set(dates);
  const yesterday = addDays(today, -1);

  let anchor: string;
  if (dateSet.has(today)) {
    anchor = today;
  } else if (dateSet.has(yesterday)) {
    anchor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  let cursor = anchor;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

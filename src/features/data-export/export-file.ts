import { addDays } from '@/lib/date';

export type DateRangePreset = 'all' | 'last30' | 'last90' | 'last365';

const PRESET_DAYS: Record<Exclude<DateRangePreset, 'all'>, number> = {
  last30: 30,
  last90: 90,
  last365: 365,
};

/** `base`/`today` (an already-formatted `YYYY-MM-DD`) → `mera-<base>-<today>.<ext>`,
 * restricted to the one safe charset — `base` is always one of this
 * module's own dataset ids/literals, never user text, but the filter is
 * applied anyway rather than trusted blindly. */
export function exportFileName(base: string, today: string, ext: string): string {
  const safeBase = base.replace(/[^a-zA-Z0-9-]/g, '-');
  const safeExt = ext.replace(/[^a-zA-Z0-9]/g, '');
  return `mera-${safeBase}-${today}.${safeExt}`;
}

/** The inclusive `[from, to]` window a preset means, anchored on `today`
 * (`YYYY-MM-DD`) — `'all'` has no bounds. */
export function dateRangeForPreset(preset: DateRangePreset, today: string): { from: string | null; to: string | null } {
  if (preset === 'all') {
    return { from: null, to: null };
  }
  const days = PRESET_DAYS[preset];
  // `today` itself counts as one of the `days` — e.g. "last30" is
  // [today - 29, today], 30 calendar days inclusive.
  return { from: addDays(today, -(days - 1)), to: today };
}

/** Keeps only rows whose `date` (`YYYY-MM-DD`, lexicographically
 * comparable) falls within `[from, to]` — either bound `null` means
 * unbounded on that side. Both bounds are inclusive. */
export function filterByDateRange<T extends { date: string }>(rows: T[], from: string | null, to: string | null): T[] {
  return rows.filter((row) => (from === null || row.date >= from) && (to === null || row.date <= to));
}

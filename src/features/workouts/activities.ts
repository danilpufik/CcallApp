// MET (Metabolic Equivalent of Task) values approximated from the 2011
// Compendium of Physical Activities (Ainsworth et al.) — a well-known,
// publicly documented reference for activity energy cost, not an exact
// per-person measurement.
export interface Activity {
  key: string;
  met: number;
}

export const ACTIVITIES: Activity[] = [
  { key: 'walking', met: 3.5 },
  { key: 'brisk_walking', met: 4.5 },
  { key: 'running', met: 9.0 },
  { key: 'cycling', met: 7.0 },
  { key: 'strength', met: 5.0 },
  { key: 'swimming', met: 6.0 },
  { key: 'yoga', met: 2.5 },
  { key: 'hiit', met: 8.0 },
  { key: 'dancing', met: 5.0 },
  { key: 'football', met: 7.0 },
  { key: 'basketball', met: 6.5 },
  { key: 'hiking', met: 6.0 },
  { key: 'jump_rope', met: 11.0 },
  { key: 'stretching', met: 2.3 },
  { key: 'other', met: 4.0 },
];

const DEFAULT_ACTIVITY = ACTIVITIES.find((activity) => activity.key === 'other')!;

/** Returns the matching activity, or undefined for a key not in the
 * catalog (e.g. an older/removed key still sitting in a saved row) — see
 * getActivityOrDefault for the MET fallback used when estimating calories
 * for such a row. */
export function getActivity(key: string): Activity | undefined {
  return ACTIVITIES.find((activity) => activity.key === key);
}

/** Never undefined — falls back to 'other's MET so an unrecognized
 * activity_key (from the DB, or a future removed catalog entry) still
 * produces a reasonable calorie estimate instead of breaking the row. */
export function getActivityOrDefault(key: string): Activity {
  return getActivity(key) ?? DEFAULT_ACTIVITY;
}

import type { Query } from '@tanstack/react-query';

// Pure logic only — no AsyncStorage/persister import — so this can be unit
// tested without a native-module mock. See query-client.ts for the
// QueryClient/persister wiring that uses this.

// Must be >= the persister's `maxAge` in query-client.ts — otherwise a query
// restored from disk is immediately eligible for garbage collection before
// anyone reads it.
export const PERSIST_MAX_AGE = 1000 * 60 * 60 * 24 * 7; // 7 days

// Bump this when the shape of a persisted query's data changes incompatibly,
// to invalidate caches written by an older build.
export const PERSIST_BUSTER = 'v1';

const PERSISTABLE_QUERY_KEYS = new Set([
  'food-logs',
  'weight-logs',
  'profile',
  'water-logs',
  'saved-foods',
  'food-recents',
  'daily-totals',
  'recipes',
  'meal-plan',
  'workout-logs',
  'meal-templates',
  'logged-dates',
]);

export function shouldPersistQuery(query: Query): boolean {
  return query.state.status === 'success' && PERSISTABLE_QUERY_KEYS.has(query.queryKey[0] as string);
}

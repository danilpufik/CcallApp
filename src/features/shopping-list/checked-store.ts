import AsyncStorage from '@react-native-async-storage/async-storage';

// Versioned key — same convention as reminder-store.ts's reminder-settings-v1.
const STORAGE_KEY = 'shopping-checked-v1';
const MAX_WEEKS_PER_USER = 8;

type CheckedStorage = Record<string, Record<string, string[]>>; // userId -> weekStart -> itemKeys

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/** Garbage in storage (wrong shape, corrupt JSON) is treated as empty,
 * never thrown on — same philosophy as reminder-settings.ts's parser,
 * just at the whole-document level since there's no sensible per-field
 * default for an arbitrary userId/weekStart map. */
function parseCheckedStorage(raw: unknown): CheckedStorage {
  if (!isRecord(raw)) {
    return {};
  }
  const result: CheckedStorage = {};
  for (const [userId, weeks] of Object.entries(raw)) {
    if (!isRecord(weeks)) {
      continue;
    }
    const userWeeks: Record<string, string[]> = {};
    for (const [weekStart, keys] of Object.entries(weeks)) {
      if (isStringArray(keys)) {
        userWeeks[weekStart] = keys;
      }
    }
    if (Object.keys(userWeeks).length > 0) {
      result[userId] = userWeeks;
    }
  }
  return result;
}

async function readStorage(): Promise<CheckedStorage> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (stored === null) {
    return {};
  }
  try {
    return parseCheckedStorage(JSON.parse(stored));
  } catch {
    return {};
  }
}

export async function loadChecked(userId: string, weekStart: string): Promise<string[]> {
  const storage = await readStorage();
  return storage[userId]?.[weekStart] ?? [];
}

let chain: Promise<unknown> = Promise.resolve();

async function persist(userId: string, weekStart: string, keys: string[]): Promise<void> {
  const storage = await readStorage();
  const userWeeks = { ...(storage[userId] ?? {}), [weekStart]: keys };
  // Keep only the MAX_WEEKS_PER_USER most recent weeks — weekStart strings
  // sort lexicographically the same as chronologically (YYYY-MM-DD), so a
  // plain string sort is enough. Without this, a user who opens the
  // shopping list most weeks would grow this record forever.
  const keptWeeks = Object.keys(userWeeks).sort().slice(-MAX_WEEKS_PER_USER);
  const trimmed: Record<string, string[]> = {};
  for (const week of keptWeeks) {
    trimmed[week] = userWeeks[week]!;
  }
  storage[userId] = trimmed;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage)).catch(() => {});
}

/**
 * Serializes writes behind a chain — AsyncStorage's getItem+setItem is not
 * atomic, so two saveChecked calls fired back-to-back (two quick taps)
 * could otherwise both read the same stale snapshot and the second write
 * would silently clobber the first's change. Mirrors reminder-scheduler.ts's
 * syncChain pattern. The chain itself must never stay rejected, or every
 * later save would be skipped; callers still see any rejection through the
 * returned promise (though persist() never actually throws — AsyncStorage
 * errors are swallowed above).
 */
export function saveChecked(userId: string, weekStart: string, keys: string[]): Promise<void> {
  const run = chain.then(() => persist(userId, weekStart, keys));
  chain = run.catch(() => {});
  return run;
}

/** Sign-out / delete-account (see auth-context.tsx) — checked marks are a
 * device property, not an account property, same reasoning as
 * reminder-store.ts's clearReminderSettings. */
export function clearShoppingChecked(): Promise<void> {
  const run = chain.then(() => AsyncStorage.removeItem(STORAGE_KEY).catch(() => {}));
  chain = run.catch(() => {});
  return run;
}

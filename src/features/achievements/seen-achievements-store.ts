import AsyncStorage from '@react-native-async-storage/async-storage';

// Versioned key — same convention as checked-store.ts's shopping-checked-v1.
const STORAGE_KEY = 'achievements-seen-v1';

type SeenStorage = Record<string, string[]>; // userId -> seen achievement ids

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/** Garbage in storage is treated as empty, never thrown on — same
 * philosophy as checked-store.ts's parser. */
function parseSeenStorage(raw: unknown): SeenStorage {
  if (!isRecord(raw)) {
    return {};
  }
  const result: SeenStorage = {};
  for (const [userId, ids] of Object.entries(raw)) {
    if (isStringArray(ids)) {
      result[userId] = ids;
    }
  }
  return result;
}

async function readStorage(): Promise<SeenStorage> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (stored === null) {
    return {};
  }
  try {
    return parseSeenStorage(JSON.parse(stored));
  } catch {
    return {};
  }
}

export async function loadSeenAchievements(userId: string): Promise<string[]> {
  const storage = await readStorage();
  return storage[userId] ?? [];
}

let chain: Promise<unknown> = Promise.resolve();

async function persist(userId: string, ids: string[]): Promise<void> {
  const storage = await readStorage();
  storage[userId] = ids;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(storage)).catch(() => {});
}

/** Serializes writes behind a chain — same reasoning as checked-store.ts's
 * saveChecked: AsyncStorage's getItem+setItem isn't atomic. */
export function saveSeenAchievements(userId: string, ids: string[]): Promise<void> {
  const run = chain.then(() => persist(userId, ids));
  chain = run.catch(() => {});
  return run;
}

/** Sign-out / delete-account (see auth-context.tsx) — a device property,
 * same reasoning as clearShoppingChecked. */
export function clearSeenAchievements(): Promise<void> {
  const run = chain.then(() => AsyncStorage.removeItem(STORAGE_KEY).catch(() => {}));
  chain = run.catch(() => {});
  return run;
}

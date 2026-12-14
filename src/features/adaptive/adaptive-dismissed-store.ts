import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// Versioned key — same convention as activity-settings-v1/fasting-v1.
const STORAGE_KEY = 'adaptive-dismissed-v1';

// The Monday (see meal-plan/week.ts's getWeekStart) of the week the "Не
// зараз" dismissal applies to — null once a new week starts, since the
// stored value no longer matches that week's getWeekStart result.
let dismissedWeekStart: string | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

// Called once at startup (see _layout.tsx), mirroring loadActivitySettings.
export async function loadAdaptiveDismissed(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  dismissedWeekStart = typeof stored === 'string' && stored.length > 0 ? stored : null;
  notify();
}

export function dismissAdaptiveCheckIn(weekStart: string): void {
  dismissedWeekStart = weekStart;
  notify();
  AsyncStorage.setItem(STORAGE_KEY, weekStart).catch(() => {});
}

// Sign-out / delete-account (see auth-context.tsx) — a device-local
// preference, wiped alongside the rest of this user's local state rather
// than left pointing at a no-longer-signed-in account.
export async function clearAdaptiveDismissed(): Promise<void> {
  dismissedWeekStart = null;
  notify();
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): string | null {
  return dismissedWeekStart;
}

export function useIsAdaptiveCheckInDismissed(weekStart: string): boolean {
  const stored = useSyncExternalStore(subscribe, getSnapshot, () => null);
  return stored === weekStart;
}

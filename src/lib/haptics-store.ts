import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { parseHapticsEnabled } from './haptics-preference';

// Versioned key — same convention as the app's other device-local settings
// (activity-settings-v1, shopping-checked-v1, ...).
const STORAGE_KEY = 'haptics-enabled-v1';

let enabled = true;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function setHapticsEnabled(next: boolean): void {
  enabled = next;
  notify();
  AsyncStorage.setItem(STORAGE_KEY, String(next)).catch(() => {});
}

// Called once at startup (see _layout.tsx), before the first render, so the
// toggle never flashes the wrong state. AsyncStorage always hands back a
// string ('true'/'false') or null — both are valid input to
// parseHapticsEnabled as-is, no extra parsing needed.
export async function loadHapticsPreference(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  enabled = parseHapticsEnabled(stored);
  notify();
}

/** Plain getter (no React) — haptics.ts reads this synchronously, since a
 * haptic call site is never itself a component. */
export function getHapticsEnabled(): boolean {
  return enabled;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): boolean {
  return enabled;
}

export function useHapticsEnabled(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}

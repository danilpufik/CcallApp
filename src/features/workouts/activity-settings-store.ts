import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { DEFAULT_ACTIVITY_SETTINGS, parseActivitySettings, type ActivitySettings } from './activity-settings';

// Versioned key — same convention as reminder-settings-v1.
const STORAGE_KEY = 'activity-settings-v1';

let settings: ActivitySettings = DEFAULT_ACTIVITY_SETTINGS;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

// Called once at startup (see _layout.tsx), mirroring loadReminderSettings.
export async function loadActivitySettings(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (stored === null) {
    settings = DEFAULT_ACTIVITY_SETTINGS;
    notify();
    return;
  }
  try {
    settings = parseActivitySettings(JSON.parse(stored));
  } catch {
    settings = DEFAULT_ACTIVITY_SETTINGS;
  }
  notify();
}

export function setActivitySettings(next: ActivitySettings): void {
  settings = next;
  notify();
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

export function getActivitySettings(): ActivitySettings {
  return settings;
}

// Sign-out / delete-account (see auth-context.tsx) — same reasoning as
// clearReminderSettings: a device-local preference, wiped alongside the
// rest of this user's local state rather than left pointing at a
// no-longer-signed-in account.
export async function clearActivitySettings(): Promise<void> {
  settings = DEFAULT_ACTIVITY_SETTINGS;
  notify();
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ActivitySettings {
  return settings;
}

// The SSR/not-yet-loaded snapshot is the same safe default ('off') the
// real loaded value could be — so there's no "blink" once loadActivitySettings
// resolves: either it stays 'off', or it flips to whatever was actually saved.
export function useActivitySettings(): ActivitySettings {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_ACTIVITY_SETTINGS);
}

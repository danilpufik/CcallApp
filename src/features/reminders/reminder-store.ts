import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { DEFAULT_REMINDER_SETTINGS, parseReminderSettings, type ReminderSettings } from './reminder-settings';

// Versioned key — bump the suffix (not `version` inside the stored value)
// if the shape ever changes incompatibly, same convention as
// query-persistence.ts's PERSIST_BUSTER.
const STORAGE_KEY = 'reminder-settings-v1';

let settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

// Called once at startup (see _layout.tsx), before syncReminders runs, so
// the very first sync already reflects whatever was saved on a previous run.
export async function loadReminderSettings(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (stored === null) {
    settings = DEFAULT_REMINDER_SETTINGS;
    notify();
    return;
  }
  try {
    settings = parseReminderSettings(JSON.parse(stored));
  } catch {
    // Corrupt JSON, not just a corrupt field — parseReminderSettings can
    // only help once we have a parsed object to inspect.
    settings = DEFAULT_REMINDER_SETTINGS;
  }
  notify();
}

export function setReminderSettings(next: ReminderSettings): void {
  settings = next;
  notify();
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

export function getReminderSettings(): ReminderSettings {
  return settings;
}

// Sign-out / delete-account (see auth-context.tsx): reminders are a
// device property, not an account property, but leaving a signed-out
// device's reminders scheduled against a no-longer-valid account would be
// confusing, so they're wiped alongside the rest of that user's local state.
export async function clearReminderSettings(): Promise<void> {
  settings = DEFAULT_REMINDER_SETTINGS;
  notify();
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ReminderSettings {
  return settings;
}

export function useReminderSettings(): ReminderSettings {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_REMINDER_SETTINGS);
}

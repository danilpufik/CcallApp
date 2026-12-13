import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { DEFAULT_FASTING_STATE, parseFastingState, type FastingProtocolHours, type FastingState } from './fasting';

// Versioned key — same convention as activity-settings-v1/reminder-settings-v1.
const STORAGE_KEY = 'fasting-v1';

let state: FastingState = DEFAULT_FASTING_STATE;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

function persist(next: FastingState): void {
  state = next;
  notify();
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

// Called once at startup (see _layout.tsx), mirroring loadActivitySettings.
export async function loadFastingState(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (stored === null) {
    state = DEFAULT_FASTING_STATE;
    notify();
    return;
  }
  try {
    state = parseFastingState(JSON.parse(stored));
  } catch {
    state = DEFAULT_FASTING_STATE;
  }
  notify();
}

export function setFastingEnabled(enabled: boolean): void {
  persist({ ...state, enabled });
}

export function setProtocol(protocolHours: FastingProtocolHours): void {
  persist({ ...state, protocolHours });
}

export function startFast(): void {
  persist({ ...state, startedAt: new Date().toISOString() });
}

export function endFast(): void {
  persist({ ...state, startedAt: null });
}

/** Restores a specific start time — used by the "Undo" action on the
 * end-fast toast, since ending a fast has no confirmation dialog of its own
 * (it's a reversible, low-stakes action; see the Today screen). */
export function resumeFast(startedAt: string): void {
  persist({ ...state, startedAt });
}

export function getFastingState(): FastingState {
  return state;
}

// Sign-out / delete-account (see auth-context.tsx) — a device-local
// preference, wiped alongside the rest of this user's local state rather
// than left pointing at a no-longer-signed-in account.
export async function clearFastingState(): Promise<void> {
  state = DEFAULT_FASTING_STATE;
  notify();
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): FastingState {
  return state;
}

export function useFastingState(): FastingState {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_FASTING_STATE);
}

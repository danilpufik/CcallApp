import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

import { parseStoredTheme, type ThemePreference } from './theme-preference';

const STORAGE_KEY = 'app-theme';

let preference: ThemePreference = 'system';
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

// Native builds (and Expo Go) expose Appearance.setColorScheme; react-native-web
// does not implement it at all — its Appearance is backed solely by
// `matchMedia('(prefers-color-scheme: dark)')`, with no override mechanism
// (see node_modules/react-native-web/dist/exports/Appearance). Calling it
// unconditionally would throw on web. useEffectiveColorScheme is what actually
// makes the override work on every platform; this call is extra so native
// system chrome (keyboard appearance, native alerts) matches the chosen theme too.
//
// 'system' maps to 'unspecified', not null: the installed native spec
// (react-native/src/private/specs_DEPRECATED/modules/NativeAppearance.js)
// types ColorSchemeName as 'light' | 'dark' | 'unspecified' with no null
// member, and Android's AppearanceModule.kt confirms 'unspecified' is what
// actually resets to AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM — the task's
// original "null | 'light' | 'dark'" assumption does not match the real API.
function applyToAppearance(next: ThemePreference): void {
  if (typeof Appearance.setColorScheme === 'function') {
    Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
  }
}

export function setThemePreference(next: ThemePreference): void {
  preference = next;
  applyToAppearance(next);
  notify();
  AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
}

// Called once at startup (see _layout.tsx), before the first render, so the
// app never flashes the wrong theme and then corrects itself.
export async function loadThemePreference(): Promise<void> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  preference = parseStoredTheme(stored);
  applyToAppearance(preference);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ThemePreference {
  return preference;
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, getSnapshot, () => 'system');
}

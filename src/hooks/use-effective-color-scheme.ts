import { useThemePreference } from '@/lib/theme-store';

import { useColorScheme } from './use-color-scheme';

// Combines the OS scheme with the user's manual override (see theme-store.ts).
// On web, Appearance.setColorScheme doesn't exist, so the override would
// otherwise have no visible effect at all — this is what actually makes
// "Light"/"Dark" (as opposed to "System") work there.
export function useEffectiveColorScheme(): 'light' | 'dark' {
  const osScheme = useColorScheme();
  const preference = useThemePreference();
  if (preference !== 'system') {
    return preference;
  }
  return osScheme === 'dark' ? 'dark' : 'light';
}

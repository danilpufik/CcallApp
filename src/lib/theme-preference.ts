export type ThemePreference = 'system' | 'light' | 'dark';

export function parseStoredTheme(value: string | null | undefined): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export const SUPPORTED_LANGUAGES = [
  { code: 'uk', nativeLabel: 'Українська' },
  { code: 'en', nativeLabel: 'English' },
  { code: 'es', nativeLabel: 'Español' },
  { code: 'de', nativeLabel: 'Deutsch' },
  { code: 'fr', nativeLabel: 'Français' },
  { code: 'pl', nativeLabel: 'Polski' },
  { code: 'pt', nativeLabel: 'Português' },
  { code: 'it', nativeLabel: 'Italiano' },
  { code: 'tr', nativeLabel: 'Türkçe' },
  { code: 'nl', nativeLabel: 'Nederlands' },
  { code: 'cs', nativeLabel: 'Čeština' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import cs from './locales/cs.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import nl from './locales/nl.json';
import pl from './locales/pl.json';
import pt from './locales/pt.json';
import tr from './locales/tr.json';
import uk from './locales/uk.json';
import { SUPPORTED_LANGUAGES, type LanguageCode } from './languages';

const resources = {
  uk: { translation: uk },
  en: { translation: en },
  es: { translation: es },
  de: { translation: de },
  fr: { translation: fr },
  pl: { translation: pl },
  pt: { translation: pt },
  it: { translation: it },
  tr: { translation: tr },
  nl: { translation: nl },
  cs: { translation: cs },
};

export const LANGUAGE_STORAGE_KEY = 'app-language';

function detectDeviceLanguage(): LanguageCode {
  const deviceCode = Localization.getLocales()[0]?.languageCode;
  const match = SUPPORTED_LANGUAGES.find((lang) => lang.code === deviceCode);
  return match ? match.code : 'en';
}

export async function initI18n(): Promise<void> {
  const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
  const initialLanguage: LanguageCode = (stored as LanguageCode | null) ?? detectDeviceLanguage();
  await i18n.use(initReactI18next).init({
    resources,
    lng: initialLanguage,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    compatibilityJSON: 'v4',
  });
}

export async function changeAppLanguage(code: LanguageCode): Promise<void> {
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  await i18n.changeLanguage(code);
}

// Single place for this: `languageChanged` fires both from `initI18n`'s own
// `i18n.init()` and from every later `changeAppLanguage` call, so one
// listener covers the initial load and every subsequent switch. Guarded by
// `document`'s existence (not `Platform.OS === 'web'`) — harmless either
// way, since `initI18n` only ever runs inside a `useEffect` in the root
// layout, never during the Node-based static web export's render pass.
i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng;
  }
});

export default i18n;

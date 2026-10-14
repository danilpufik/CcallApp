import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguagePicker } from '@/components/form/language-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { changeAppLanguage } from '@/i18n';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { supabase } from '@/lib/supabase';

export default function AuthWelcome() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [startingOnboarding, setStartingOnboarding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);

  const currentLanguage = SUPPORTED_LANGUAGES.find((lang) => lang.code === i18n.language);

  function handleLanguageChange(code: LanguageCode) {
    changeAppLanguage(code);
    setLanguagePickerOpen(false);
  }

  async function handleGetStarted() {
    setStartingOnboarding(true);
    setError(null);
    try {
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) {
        throw signInError;
      }
      // The auth guard in the root layout reacts to the new session on its own.
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setStartingOnboarding(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="title" style={styles.title}>
          CcallApp
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
          {t('auth.welcomeSubtitle')}
        </ThemedText>

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        <View style={styles.buttons}>
          <Pressable
            onPress={handleGetStarted}
            disabled={startingOnboarding}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={[styles.button, startingOnboarding && styles.disabled]}>
              <ThemedText type="smallBold">{startingOnboarding ? '...' : t('auth.getStarted')}</ThemedText>
            </ThemedView>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(auth)/login')}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundElement" style={styles.button}>
              <ThemedText type="smallBold">{t('auth.signIn')}</ThemedText>
            </ThemedView>
          </Pressable>
        </View>

        <View style={styles.languageSection}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('settings.language')}
          </ThemedText>
          <Pressable onPress={() => setLanguagePickerOpen((prev) => !prev)} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText type="linkPrimary">{currentLanguage?.nativeLabel}</ThemedText>
          </Pressable>
          {languagePickerOpen ? (
            <View style={styles.languagePickerWrapper}>
              <LanguagePicker value={i18n.language as LanguageCode} onChange={handleLanguageChange} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
  },
  error: {
    color: '#E5484D',
    textAlign: 'center',
  },
  buttons: {
    gap: Spacing.two,
  },
  languageSection: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  languagePickerWrapper: {
    alignSelf: 'stretch',
    paddingTop: Spacing.two,
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});

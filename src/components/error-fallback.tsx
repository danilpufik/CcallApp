import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import i18n from '@/i18n';

// This boundary can catch an error thrown before initI18n() resolves (it
// renders outside QueryClientProvider/AuthProvider/ThemeProvider, see the
// root layout), so i18n may not be ready yet — fall back to hardcoded
// English in that case rather than rendering untranslated keys.
const FALLBACK_STRINGS = {
  title: 'Something went wrong',
  message: 'The app ran into an unexpected error. You can try again.',
  retry: 'Try again',
};

export interface ErrorFallbackProps {
  error: Error;
  onRetry: () => void;
}

export function ErrorFallback({ error, onRetry }: ErrorFallbackProps) {
  const { t } = useTranslation();
  const canTranslate = i18n.isInitialized;

  useEffect(() => {
    // The splash is normally hidden by AnimatedSplashOverlay once the app
    // becomes ready, but that never runs if the crash happened before then —
    // hide it here too so the user isn't stuck looking at the splash image.
    // SplashScreen.hideAsync() rejects if the splash is already hidden.
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.content}>
        <ThemedText type="subtitle">{canTranslate ? t('errorBoundary.title') : FALLBACK_STRINGS.title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {canTranslate ? t('errorBoundary.message') : FALLBACK_STRINGS.message}
        </ThemedText>

        <Pressable onPress={onRetry} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundSelected" style={styles.button}>
            <ThemedText type="smallBold">{canTranslate ? t('errorBoundary.retry') : FALLBACK_STRINGS.retry}</ThemedText>
          </ThemedView>
        </Pressable>

        {__DEV__ ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.devMessage}>
            {error.message}
          </ThemedText>
        ) : null}
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.four,
    gap: Spacing.four,
    justifyContent: 'center',
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  devMessage: {
    fontSize: 12,
  },
});

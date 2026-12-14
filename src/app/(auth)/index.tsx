import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguagePicker } from '@/components/form/language-picker';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Duration } from '@/constants/motion';
import { Layout, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { useTheme } from '@/hooks/use-theme';
import { changeAppLanguage } from '@/i18n';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { supabase } from '@/lib/supabase';

const BRAND_ICON_SIZE = 72;

export default function AuthWelcome() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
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
        <View style={styles.screen}>
          <View style={styles.brandBlock}>
            <Image source={require('@/assets/images/icon.png')} style={[styles.brandIcon, { borderRadius: Radius.xl }]} />
            <ThemedText type="display" style={styles.centerText}>
              Mera
            </ThemedText>
            <ThemedText type="default" themeColor="textSecondary" numberOfLines={2} style={styles.centerText}>
              {t('auth.welcomeSubtitle')}
            </ThemedText>

            {error ? (
              <Animated.View
                entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                <ThemedText type="caption" themeColor="danger" style={styles.centerText}>
                  {error}
                </ThemedText>
              </Animated.View>
            ) : null}
          </View>

          <View style={styles.bottomBlock}>
            <View style={styles.buttons}>
              <Button variant="primary" fullWidth loading={startingOnboarding} onPress={handleGetStarted}>
                {t('auth.getStarted')}
              </Button>
              <Button variant="secondary" fullWidth onPress={() => router.push('/(auth)/login')}>
                {t('auth.signIn')}
              </Button>
            </View>

            <View style={styles.languageSection}>
              <PressableScale
                onPress={() => setLanguagePickerOpen((prev) => !prev)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('settings.language')}
                style={styles.languageButton}>
                <SymbolView name={{ ios: 'globe', android: 'language', web: 'language' }} size={16} tintColor={theme.primary} />
                <ThemedText type="smallBold" style={{ color: theme.primary }}>
                  {currentLanguage?.nativeLabel ?? ''}
                </ThemedText>
              </PressableScale>
              {languagePickerOpen ? (
                <Animated.View
                  style={styles.languagePickerWrapper}
                  entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                  exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                  <LanguagePicker value={i18n.language as LanguageCode} onChange={handleLanguageChange} variant="chips" />
                </Animated.View>
              ) : null}
            </View>
          </View>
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
    padding: Layout.screenPadding,
  },
  screen: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    justifyContent: 'space-between',
  },
  brandBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  brandIcon: {
    width: BRAND_ICON_SIZE,
    height: BRAND_ICON_SIZE,
  },
  centerText: {
    textAlign: 'center',
  },
  bottomBlock: {
    width: '100%',
    gap: Spacing.four,
  },
  buttons: {
    width: '100%',
    gap: Spacing.two,
  },
  languageSection: {
    width: '100%',
    alignItems: 'center',
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    height: Layout.controlHeightSmall,
    paddingHorizontal: Layout.cardPadding,
  },
  languagePickerWrapper: {
    alignSelf: 'stretch',
    paddingTop: Spacing.two,
  },
});

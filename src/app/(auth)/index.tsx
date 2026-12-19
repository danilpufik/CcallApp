import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WelcomeChips } from '@/components/auth/welcome-chips';
import { WelcomeFeatures } from '@/components/auth/welcome-features';
import { WelcomeGlow } from '@/components/auth/welcome-glow';
import { WelcomeLanguageSwitcher } from '@/components/auth/welcome-language-switcher';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Layout, MaxContentWidth, Radius, Spacing, interFont } from '@/constants/theme';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { featureRowsForHeight } from '@/features/auth/welcome-layout';
import { supabase } from '@/lib/supabase';

const BRAND_ICON_SIZE = 52;

export default function AuthWelcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const { height, fontScale } = useWindowDimensions();
  const [chipAreaHeight, setChipAreaHeight] = useState(0);
  const [startingOnboarding, setStartingOnboarding] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    // The glow sits OUTSIDE the SafeAreaView so it paints under the status
    // bar too — inside, the safe-area strip stayed flat black and showed a
    // hard seam where the gradient started.
    <View style={styles.full}>
      <WelcomeGlow />
      <SafeAreaView style={styles.safeArea}>
      <View style={styles.root}>
        <WelcomeLanguageSwitcher />

        <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent} showsVerticalScrollIndicator={false}>
          {/* Free space above the bottom block — the chips live inside it
              (percent positions of THIS area), so they can't overlap it. */}
          <View style={styles.chipArea} onLayout={(e) => setChipAreaHeight(e.nativeEvent.layout.height)}>
            <WelcomeChips areaHeight={chipAreaHeight} />
          </View>
          <View style={styles.bottomBlock}>
            <Image source={require('@/assets/images/icon.png')} style={[styles.brandIcon, { borderRadius: Radius.xl }]} />
            <ThemedText type="default" style={styles.wordmark} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
              Mera
            </ThemedText>
            <ThemedText type="default" themeColor="textSecondary" numberOfLines={2}>
              {t('auth.welcomeSubtitle')}
            </ThemedText>

            <WelcomeFeatures rows={featureRowsForHeight(height, fontScale)} />

            {error ? (
              <Animated.View
                entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                accessibilityLiveRegion="polite"
                accessibilityRole={Platform.OS === 'web' ? 'alert' : undefined}>
                <ThemedText type="caption" themeColor="danger">
                  {error}
                </ThemedText>
              </Animated.View>
            ) : null}

            <View style={styles.buttons}>
              <Button variant="primary" fullWidth loading={startingOnboarding} onPress={handleGetStarted}>
                {t('auth.getStarted')}
              </Button>
              <Button variant="secondary" fullWidth onPress={() => router.push('/(auth)/login')}>
                {t('auth.signIn')}
              </Button>
            </View>
          </View>
        </ScrollView>
      </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  full: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  root: {
    flex: 1,
    position: 'relative',
  },
  screen: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  // `flexGrow: 1` lets `chipArea` below keep its `flex: 1` sizing when
  // content fits the screen (unchanged from before) — content taller than
  // the screen (large Dynamic Type) scrolls instead of being clipped.
  screenContent: {
    flexGrow: 1,
    padding: Layout.screenPadding,
  },
  chipArea: {
    flex: 1,
    position: 'relative',
  },
  bottomBlock: {
    width: '100%',
    gap: Spacing.three,
  },
  brandIcon: {
    width: BRAND_ICON_SIZE,
    height: BRAND_ICON_SIZE,
  },
  wordmark: {
    ...interFont(600),
    fontSize: 60,
    lineHeight: 60,
    letterSpacing: -2,
  },
  buttons: {
    width: '100%',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});

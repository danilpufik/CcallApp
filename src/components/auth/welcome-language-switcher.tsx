import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { LanguagePicker } from '@/components/form/language-picker';
import { ThemedText } from '@/components/themed-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Duration } from '@/constants/motion';
import { Layout, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { changeAppLanguage } from '@/i18n';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';

/**
 * Compact language pill (globe + short code, e.g. "UK") with a dropdown
 * card underneath — a plain absolute overlay, never RN's `<Modal>` (it eats
 * touches over native screens on iOS). Everything here (pill, backdrop,
 * dropdown) renders as a sibling the caller mounts directly inside its own
 * `position: 'relative'` screen root, so `position: 'absolute'` on each
 * resolves against the FULL screen, not just this component's own box —
 * that's what lets the backdrop catch an outside tap anywhere on screen.
 */
export function WelcomeLanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const currentLanguage = SUPPORTED_LANGUAGES.find((lang) => lang.code === i18n.language);

  function handleChange(code: LanguageCode) {
    changeAppLanguage(code);
    setOpen(false);
  }

  return (
    <>
      <View style={styles.pillWrap}>
        <PressableScale
          onPress={() => setOpen((prev) => !prev)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${t('settings.language')}: ${currentLanguage?.nativeLabel ?? ''}`}
          accessibilityState={{ expanded: open }}
          style={[styles.pill, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <SymbolView name={{ ios: 'globe', android: 'language', web: 'language' }} size={16} tintColor={theme.primary} />
          <ThemedText type="smallBold" style={{ color: theme.primary }} maxFontSizeMultiplier={1.3}>
            {(currentLanguage?.code ?? '').toUpperCase()}
          </ThemedText>
        </PressableScale>
      </View>

      {open ? (
        <>
          <Pressable
            style={[StyleSheet.absoluteFill, styles.backdrop]}
            onPress={() => setOpen(false)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <Animated.View
            style={[styles.dropdown, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
            entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
            <LanguagePicker value={i18n.language as LanguageCode} onChange={handleChange} variant="chips" />
          </Animated.View>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  pillWrap: {
    position: 'absolute',
    top: Spacing.two,
    right: Layout.screenPadding,
    zIndex: 50,
  },
  backdrop: {
    zIndex: 40,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: Layout.minTouch,
    paddingHorizontal: Layout.cardPadding,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  dropdown: {
    position: 'absolute',
    top: Spacing.two + Layout.minTouch + Spacing.two,
    right: Layout.screenPadding,
    zIndex: 51,
    maxWidth: 280,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
});

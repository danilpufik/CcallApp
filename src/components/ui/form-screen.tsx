import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';

import { Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { CenteredColumn } from './centered-column';
import { ScreenGlow } from './screen-glow';

const FADE_HEIGHT = 28;
// Extra bottom padding under the scroll content when a `footer` is present —
// enough room that the last field never sits behind the pinned button.
const FOOTER_CONTENT_SPACE = 96;

type FormScreenProps = PropsWithChildren<{
  /** Pinned bottom zone (usually the primary CTA button) — fades the
   * content out behind it, same gradient technique as Today/Kitchen. */
  footer?: ReactNode;
  /** Fixed zone above the `ScrollView` (usually a `ScreenHeader`) — stays
   * put while `children` scrolls, instead of scrolling away with it. */
  header?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}>;

/** `ScreenGlow` + `SafeAreaView` + `KeyboardAvoidingView` + `ScrollView` +
 * an optional pinned bottom zone — the shared shell for login, onboarding,
 * and every full-screen form in the redesign. */
export function FormScreen({ header, footer, contentStyle, children }: FormScreenProps) {
  const theme = useTheme();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenGlow />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <CenteredColumn>
          {header}
          <ScrollView
            contentContainerStyle={[styles.content, footer ? styles.contentWithFooter : null, contentStyle]}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? (
            <View style={styles.footerWrap} pointerEvents="box-none">
              <Svg width="100%" height={FADE_HEIGHT} style={styles.footerFade} pointerEvents="none">
                <Defs>
                  <LinearGradient id="formScreenBottomFade" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={theme.background} stopOpacity={0} />
                    <Stop offset="100%" stopColor={theme.background} stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width="100%" height={FADE_HEIGHT} fill="url(#formScreenBottomFade)" />
              </Svg>
              <View style={[styles.footerInner, { backgroundColor: theme.background }]}>{footer}</View>
            </View>
          ) : null}
        </CenteredColumn>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  contentWithFooter: {
    paddingBottom: FOOTER_CONTENT_SPACE,
  },
  footerWrap: {
    // Edge-to-edge, not inset by `screenPadding` — the fade + opaque backing
    // below need to cover the FULL screen width so there's no visible seam
    // between them and the margins beside the button; the button itself
    // gets its horizontal inset from `footerInner` instead.
    paddingBottom: Spacing.three,
  },
  footerFade: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    right: 0,
  },
  footerInner: {
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.two,
  },
});

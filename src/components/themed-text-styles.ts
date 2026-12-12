import { Platform, StyleSheet } from 'react-native';

import { Fonts, interFont } from '@/constants/theme';

// Split out from themed-text.tsx so this StyleSheet (and the Inter font
// weight map it uses) can be imported — by themed-text.test.ts, among
// others — without pulling in `useTheme`/AsyncStorage.
export const themedTextStyles = StyleSheet.create({
  // Large figures — calorie/weight totals on "Today"/"Progress".
  display: {
    fontSize: 44,
    lineHeight: 48,
    ...interFont(600),
    letterSpacing: -0.02 * 44,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    ...interFont(400),
  },
  // Was 48/52 — the redesign's largest heading is now `display` instead;
  // `title` becomes a page-level heading one step down from that.
  title: {
    fontSize: 28,
    lineHeight: 34,
    ...interFont(600),
    letterSpacing: -0.01 * 28,
  },
  // Was 32/44 — now a card-level heading, intentionally smaller.
  subtitle: {
    fontSize: 22,
    lineHeight: 28,
    ...interFont(600),
  },
  // Section headings within a screen (e.g. a meal-type header) — between
  // `subtitle` and `default` in weight.
  headline: {
    fontSize: 18,
    lineHeight: 24,
    ...interFont(600),
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    ...interFont(500),
  },
  // Was 700 — softened to 600 to match the rest of the new scale's weights.
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    ...interFont(600),
  },
  // Secondary/helper copy, one step down from `small`.
  caption: {
    fontSize: 13,
    lineHeight: 18,
    ...interFont(500),
  },
  // Overline-style labels (form field labels, chip text) — case is the
  // caller's choice; this never forces uppercase on its own.
  label: {
    fontSize: 12,
    lineHeight: 16,
    ...interFont(600),
    letterSpacing: 0.04 * 12,
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
    ...interFont(400),
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    ...interFont(400),
  },
  // Stays on the platform monospace font regardless of Inter — a distinct,
  // fixed-width face is the point for code/number literals.
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
  numeric: {
    fontVariant: ['tabular-nums'],
  },
});

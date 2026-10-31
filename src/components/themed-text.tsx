import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?:
    | 'display'
    | 'default'
    | 'title'
    | 'subtitle'
    | 'headline'
    | 'small'
    | 'smallBold'
    | 'caption'
    | 'label'
    | 'link'
    | 'linkPrimary'
    | 'code';
  themeColor?: ThemeColor;
  /** Fixed-width digits (`fontVariant: ['tabular-nums']`) — use for numbers
   * that change in place (counters, progress values) so neighboring text
   * doesn't shift as the digits change. */
  numeric?: boolean;
};

export function ThemedText({ style, type = 'default', themeColor, numeric = false, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[
        { color: theme[themeColor ?? (type === 'linkPrimary' ? 'primary' : 'text')] },
        type === 'display' && styles.display,
        type === 'default' && styles.default,
        type === 'title' && styles.title,
        type === 'subtitle' && styles.subtitle,
        type === 'headline' && styles.headline,
        type === 'small' && styles.small,
        type === 'smallBold' && styles.smallBold,
        type === 'caption' && styles.caption,
        type === 'label' && styles.label,
        type === 'link' && styles.link,
        type === 'linkPrimary' && styles.linkPrimary,
        type === 'code' && styles.code,
        numeric && styles.numeric,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  // Large figures — calorie/weight totals on "Today"/"Progress".
  display: {
    fontSize: 44,
    lineHeight: 48,
    fontWeight: 600,
    letterSpacing: -0.02 * 44,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 400,
  },
  // Was 48/52 — the redesign's largest heading is now `display` instead;
  // `title` becomes a page-level heading one step down from that.
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: 600,
    letterSpacing: -0.01 * 28,
  },
  // Was 32/44 — now a card-level heading, intentionally smaller.
  subtitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 600,
  },
  // Section headings within a screen (e.g. a meal-type header) — between
  // `subtitle` and `default` in weight.
  headline: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 600,
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 500,
  },
  // Was 700 — softened to 600 to match the rest of the new scale's weights.
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 600,
  },
  // Secondary/helper copy, one step down from `small`.
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 500,
  },
  // Overline-style labels (form field labels, chip text) — case is the
  // caller's choice; this never forces uppercase on its own.
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 600,
    letterSpacing: 0.04 * 12,
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
  numeric: {
    fontVariant: ['tabular-nums'],
  },
});

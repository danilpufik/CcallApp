import type { ReactNode } from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';

type SectionHeaderProps = {
  title: string;
  /** Right-aligned helper text — ignored when `action` is also given. */
  caption?: string;
  /** Right-aligned custom control (e.g. a "See all" button) — takes
   * priority over `caption` when both are given. */
  action?: ReactNode;
  /** `'eyebrow'` renders a small-caps group label ("УКРАЇНСЬКА КУХНЯ",
   * "МІЙ ПЛАН") instead of the normal headline — non-interactive grouping
   * only, never paired with `action`/`caption`. */
  variant?: 'default' | 'eyebrow';
  style?: StyleProp<ViewStyle>;
};

export function SectionHeader({ title, caption, action, variant = 'default', style }: SectionHeaderProps) {
  if (variant === 'eyebrow') {
    return (
      <ThemedText type="label" themeColor="textSecondary" accessibilityRole="header" style={[styles.eyebrow, style]}>
        {title.toUpperCase()}
      </ThemedText>
    );
  }

  return (
    <View style={[styles.row, style]}>
      <ThemedText type="headline" accessibilityRole="header">
        {title}
      </ThemedText>
      {action ??
        (caption ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {caption}
          </ThemedText>
        ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    letterSpacing: 0.6,
  },
});

import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';

type ListRowProps = {
  title: string;
  subtitle?: string;
  /** Right-aligned value text (e.g. an amount) — rendered with `numeric`
   * for stable digit width. For a custom right-side action/control, use
   * `right` instead. */
  value?: string | number;
  right?: React.ReactNode;
  onPress?: () => void;
  /** Bottom 1px `border`-colored rule — for stacking rows into a list
   * without a surrounding Card per row. */
  divider?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ListRow({ title, subtitle, value, right, onPress, divider = false, style }: ListRowProps) {
  const theme = useTheme();

  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [onPress && pressed && styles.pressed]}>
      <View style={[styles.row, divider && { borderBottomWidth: 1, borderBottomColor: theme.border }, style]}>
        <View style={styles.titles}>
          <ThemedText type="default">{title}</ThemedText>
          {subtitle ? (
            <ThemedText type="caption" themeColor="textSecondary">
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
        {right ?? (value !== undefined ? (
          <ThemedText type="default" themeColor="textSecondary" numeric>
            {value}
          </ThemedText>
        ) : null)}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: Layout.minTouch + Spacing.one, // 48 — comfortably above minTouch
    paddingVertical: Spacing.two,
  },
  titles: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from './pressable-scale';

type ListRowProps = {
  title: string;
  /** A plain string renders as the usual secondary-colored caption line; a
   * node (e.g. a row of `MacroChip`s) renders as-is. */
  subtitle?: string | React.ReactNode;
  /** Leading content (e.g. an icon in a rounded square) — rendered before
   * the title/subtitle column. */
  left?: React.ReactNode;
  /** Right-aligned value text (e.g. an amount) — rendered with `numeric`
   * for stable digit width. For a custom right-side action/control, use
   * `right` instead. */
  value?: string | number;
  right?: React.ReactNode;
  /** A separately tappable trailing control (star, trash, pencil…). Rendered
   * as a SIBLING of the pressable row body, never inside it — a button
   * nested in a button is invalid DOM on web and double-fires taps. */
  action?: React.ReactNode;
  onPress?: () => void;
  /** Bottom 1px `border`-colored rule — for stacking rows into a list
   * without a surrounding Card per row. */
  divider?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Overrides the default screen-reader announcement. Without it, RN
   * auto-combines the row's own Text children (title/subtitle/value) into
   * one spoken label — works, but reads as a plain concatenation rather
   * than a sentence. Pass a composed sentence here for rows where that
   * matters (see `ProductResultRow` for an example). */
  accessibilityLabel?: string;
};

export function ListRow({ title, subtitle, left, value, right, action, onPress, divider = false, style, accessibilityLabel }: ListRowProps) {
  const theme = useTheme();

  if (action) {
    return (
      <View style={[styles.row, divider && { borderBottomWidth: 1, borderBottomColor: theme.border }, style]}>
        <PressableScale
          onPress={onPress}
          disabled={!onPress}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={accessibilityLabel}
          style={({ pressed }) => [styles.main, onPress && pressed && styles.pressed]}>
          <View style={styles.mainInner}>
            {left}
            <View style={styles.titles}>
              <ThemedText type="default">{title}</ThemedText>
              {typeof subtitle === 'string' ? (
                <ThemedText type="caption" themeColor="textSecondary">
                  {subtitle}
                </ThemedText>
              ) : (
                subtitle ?? null
              )}
            </View>
            {right ?? (value !== undefined ? (
              <ThemedText type="default" themeColor="textSecondary" numeric>
                {value}
              </ThemedText>
            ) : null)}
          </View>
        </PressableScale>
        {action}
      </View>
    );
  }

  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [onPress && pressed && styles.pressed]}>
      <View style={[styles.row, divider && { borderBottomWidth: 1, borderBottomColor: theme.border }, style]}>
        {left}
        <View style={styles.titles}>
          <ThemedText type="default">{title}</ThemedText>
          {typeof subtitle === 'string' ? (
            <ThemedText type="caption" themeColor="textSecondary">
              {subtitle}
            </ThemedText>
          ) : (
            subtitle ?? null
          )}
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
  main: {
    flex: 1,
  },
  mainInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  titles: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

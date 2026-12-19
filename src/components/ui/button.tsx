import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { interFont, Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { getButtonColors, type ButtonVariant } from './button-colors';
import { PressableScale } from './pressable-scale';

type ButtonSize = 'md' | 'sm';

type ButtonProps = {
  children: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  /** Replaces the label with "..." — the same loading idiom used
   * everywhere else in the app (no new spinner component). */
  loading?: boolean;
  /** Full pill radius + a soft primary-tinted shadow — the sticky
   * "+ Додати їжу" / "Створити рецепт" CTA look. Only meaningful for
   * `variant="primary"`; every other call site is unaffected by default. */
  pill?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  pill = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const colors = getButtonColors(variant, disabled, theme);
  const isInert = disabled || loading;
  // sm's visual height (40) is intentionally below Layout.minTouch (44) —
  // hitSlop pads the actual touch target back up to the minimum without
  // changing how the button looks.
  const hitSlop = size === 'sm' ? Math.ceil((Layout.minTouch - Layout.controlHeightSmall) / 2) : 0;

  return (
    <PressableScale
      onPress={onPress}
      disabled={isInert}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityState={{ disabled: isInert }}
      style={({ pressed }) => [
        styles.base,
        size === 'md' ? styles.md : styles.sm,
        fullWidth && styles.fullWidth,
        {
          backgroundColor: colors.background,
          borderWidth: colors.borderColor ? 1 : 0,
          borderColor: colors.borderColor ?? 'transparent',
        },
        pill && [styles.pill, { shadowColor: theme.primary }],
        isInert && styles.disabled,
        pressed && !isInert && styles.pressed,
        style,
      ]}>
      <ThemedText
        type={size === 'sm' ? 'smallBold' : 'default'}
        style={[styles.text, { color: colors.text }, size === 'md' && styles.mdText]}>
        {loading ? '...' : children}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  md: {
    // `minHeight` (not `height`) — a label that wraps to 2 lines at large
    // Dynamic Type sizes grows the button instead of getting clipped.
    minHeight: Layout.controlHeight,
    borderRadius: Radius.md,
    paddingHorizontal: Layout.cardPadding,
  },
  sm: {
    minHeight: Layout.controlHeightSmall,
    borderRadius: Radius.sm,
    paddingHorizontal: Layout.cardPadding,
  },
  text: {
    textAlign: 'center',
  },
  mdText: {
    ...interFont(600),
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  pill: {
    borderRadius: Radius.lg,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
});

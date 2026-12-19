import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

import { PressableScale } from './pressable-scale';

const CHIP_HEIGHT = 36;
// Pads the real touch target up to Layout.minTouch without growing the
// chip's own visual height — same idiom as Button's sm size.
const CHIP_HIT_SLOP = Math.ceil((Layout.minTouch - CHIP_HEIGHT) / 2);

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 'solid' (default) fills with `primary`/`onPrimary` when selected;
   * 'soft' fills with `primarySoft`/`onPrimarySoft` instead. */
  tone?: 'solid' | 'soft';
  style?: StyleProp<ViewStyle>;
};

export function Chip({ label, selected = false, onPress, tone = 'solid', style }: ChipProps) {
  const theme = useTheme();
  const selectedBackground = tone === 'soft' ? theme.primarySoft : theme.primary;
  const selectedText = tone === 'soft' ? theme.onPrimarySoft : theme.onPrimary;

  return (
    <PressableScale
      onPress={() => {
        haptic.selection();
        onPress?.();
      }}
      hitSlop={CHIP_HIT_SLOP}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? selectedBackground : theme.backgroundElement,
          borderWidth: selected ? 0 : 1,
          borderColor: theme.border,
        },
        pressed && styles.pressed,
        style,
      ]}>
      <ThemedText type="small" style={[styles.text, { color: selected ? selectedText : theme.text }]}>
        {label}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    // `minHeight` — a long label at large Dynamic Type sizes grows the chip
    // instead of getting clipped.
    minHeight: CHIP_HEIGHT,
    borderRadius: Radius.pill,
    paddingHorizontal: Layout.cardPadding,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    textAlign: 'center',
  },
});

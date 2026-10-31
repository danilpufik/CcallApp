import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const SEGMENT_HEIGHT = 38;
// Pads the real touch target up to Layout.minTouch without growing the
// segment's own visual height — same idiom as Button's sm size/Chip.
const SEGMENT_HIT_SLOP = Math.ceil((Layout.minTouch - SEGMENT_HEIGHT) / 2);

type SegmentedControlProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.muted }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            hitSlop={SEGMENT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.segment, pressed && styles.pressed]}>
            <View
              style={[
                styles.segmentInner,
                {
                  backgroundColor: selected ? theme.backgroundElement : 'transparent',
                  borderWidth: selected ? 1 : 0,
                  borderColor: theme.border,
                },
              ]}>
              <ThemedText type={selected ? 'smallBold' : 'small'} themeColor={selected ? 'text' : 'textSecondary'}>
                {option.label}
              </ThemedText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    padding: 3,
    gap: 2,
  },
  segment: {
    flex: 1,
  },
  segmentInner: {
    height: SEGMENT_HEIGHT,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

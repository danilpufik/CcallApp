import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Duration } from '@/constants/motion';
import { Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

import { PressableScale } from './pressable-scale';

const BOX_SIZE = 22;
const HIT_SLOP = Math.ceil((Layout.minTouch - BOX_SIZE) / 2);

type CheckboxProps = {
  checked: boolean;
  /** Omit when a surrounding row already owns the tap (e.g. a `ListRow`
   * whose `onPress` toggles this same item) — the box then renders as a
   * plain, non-interactive visual. */
  onToggle?: () => void;
  label?: string;
};

export function Checkbox({ checked, onToggle, label }: CheckboxProps) {
  const theme = useTheme();

  const box = (
    <View
      style={[
        styles.box,
        {
          borderColor: checked ? theme.primary : theme.border,
          backgroundColor: checked ? theme.primary : 'transparent',
        },
      ]}>
      {checked ? (
        <Animated.View
          entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
          <ThemedText type="label" themeColor="onPrimary">
            ✓
          </ThemedText>
        </Animated.View>
      ) : null}
    </View>
  );

  if (!onToggle) {
    return (
      <View accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label}>
        {box}
      </View>
    );
  }

  return (
    <PressableScale
      onPress={() => {
        haptic.selection();
        onToggle();
      }}
      hitSlop={HIT_SLOP}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={({ pressed }) => pressed && styles.pressed}>
      {box}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  box: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

import { PressableScale } from './pressable-scale';

const BUTTON_SIZE = 36;
// Pads the real touch target up to Layout.minTouch without growing the
// button's own visual size — same idiom as Button's sm size/Chip.
const HIT_SLOP = Math.ceil((Layout.minTouch - BUTTON_SIZE) / 2);

type StepperProps = {
  /** Already-formatted current value (e.g. "1.5", "4") — this component
   * never formats numbers itself. */
  display: string;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementDisabled?: boolean;
  incrementDisabled?: boolean;
  decrementLabel: string;
  incrementLabel: string;
  /** Disables both buttons regardless of the individual *Disabled props. */
  disabled?: boolean;
};

export function Stepper({
  display,
  onDecrement,
  onIncrement,
  decrementDisabled = false,
  incrementDisabled = false,
  decrementLabel,
  incrementLabel,
  disabled = false,
}: StepperProps) {
  const theme = useTheme();
  const isDecDisabled = disabled || decrementDisabled;
  const isIncDisabled = disabled || incrementDisabled;

  function handleDecrement() {
    haptic.selection();
    onDecrement();
  }

  function handleIncrement() {
    haptic.selection();
    onIncrement();
  }

  return (
    <View style={styles.row}>
      <PressableScale
        onPress={handleDecrement}
        disabled={isDecDisabled}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={decrementLabel}
        accessibilityState={{ disabled: isDecDisabled }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          isDecDisabled && styles.disabled,
          pressed && !isDecDisabled && styles.pressed,
        ]}>
        <ThemedText type="smallBold">−</ThemedText>
      </PressableScale>
      <ThemedText type="smallBold" numeric style={styles.value}>
        {display}
      </ThemedText>
      <PressableScale
        onPress={handleIncrement}
        disabled={isIncDisabled}
        hitSlop={HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={incrementLabel}
        accessibilityState={{ disabled: isIncDisabled }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          isIncDisabled && styles.disabled,
          pressed && !isIncDisabled && styles.pressed,
        ]}>
        <ThemedText type="smallBold">+</ThemedText>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 48,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});

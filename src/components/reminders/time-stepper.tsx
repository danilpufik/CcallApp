import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { TimeOfDay } from '@/features/reminders/reminder-settings';

const STEP_MINUTES = 15;
const MINUTES_PER_DAY = 24 * 60;

type TimeStepperProps = {
  time: TimeOfDay;
  onChange: (next: TimeOfDay) => void;
  disabled?: boolean;
};

function format(time: TimeOfDay): string {
  return `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
}

// No new packages for time pickers (per task constraints) — a simple
// +/-15 minute stepper that works identically on iOS, Android and web.
export function TimeStepper({ time, onChange, disabled }: TimeStepperProps) {
  function adjust(deltaMinutes: number) {
    const current = time.hour * 60 + time.minute;
    const next = ((current + deltaMinutes) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    onChange({ hour: Math.floor(next / 60), minute: next % 60 });
  }

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => adjust(-STEP_MINUTES)}
        disabled={disabled}
        hitSlop={8}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundSelected" style={[styles.button, disabled && styles.disabled]}>
          <ThemedText type="smallBold">−</ThemedText>
        </ThemedView>
      </Pressable>
      <ThemedText type="smallBold" style={styles.timeText}>
        {format(time)}
      </ThemedText>
      <Pressable
        onPress={() => adjust(STEP_MINUTES)}
        disabled={disabled}
        hitSlop={8}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundSelected" style={[styles.button, disabled && styles.disabled]}>
          <ThemedText type="smallBold">+</ThemedText>
        </ThemedView>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  button: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    minWidth: Spacing.six,
    alignItems: 'center',
  },
  timeText: {
    minWidth: Spacing.six,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});

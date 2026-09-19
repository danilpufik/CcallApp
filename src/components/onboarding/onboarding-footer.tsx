import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

type OnboardingFooterProps = {
  step: number;
  totalSteps: number;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  nextLoading?: boolean;
};

export function OnboardingFooter({
  step,
  totalSteps,
  onBack,
  onNext,
  nextLabel = 'Далі',
  nextDisabled = false,
  nextLoading = false,
}: OnboardingFooterProps) {
  return (
    <View style={styles.container}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.progress}>
        Крок {step} з {totalSteps}
      </ThemedText>
      <View style={styles.buttonRow}>
        {onBack ? (
          <Pressable onPress={onBack} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <ThemedView type="backgroundElement" style={styles.buttonInner}>
              <ThemedText type="smallBold">Назад</ThemedText>
            </ThemedView>
          </Pressable>
        ) : (
          <View style={styles.button} />
        )}
        <Pressable
          onPress={onNext}
          disabled={nextDisabled || nextLoading}
          style={({ pressed }) => [styles.button, pressed && !nextDisabled && styles.pressed]}>
          <ThemedView
            type={nextDisabled ? 'backgroundElement' : 'backgroundSelected'}
            style={[styles.buttonInner, (nextDisabled || nextLoading) && styles.disabled]}>
            <ThemedText type="smallBold">{nextLoading ? '...' : nextLabel}</ThemedText>
          </ThemedView>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  progress: {
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    flex: 1,
  },
  buttonInner: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});

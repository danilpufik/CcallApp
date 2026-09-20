import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

type ProgressBarProps = {
  label: string;
  consumed: number;
  target: number;
  unit: string;
};

export function ProgressBar({ label, consumed, target, unit }: ProgressBarProps) {
  const ratio = target > 0 ? consumed / target : 0;
  const widthPercent = Math.max(0, Math.min(100, ratio * 100));

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {consumed} / {target} {unit}
        </ThemedText>
      </View>
      <ThemedView type="backgroundElement" style={styles.track}>
        <ThemedView type="backgroundSelected" style={[styles.fill, { width: `${widthPercent}%` }]} />
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  track: {
    height: Spacing.two,
    borderRadius: Spacing.one,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Spacing.one,
  },
});

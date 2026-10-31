import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { computeProgressRatio } from './progress-ratio';

type ProgressBarVariant = 'primary' | 'protein' | 'carbs' | 'fat';
type ProgressBarThickness = 'regular' | 'thin';

type ProgressBarProps = {
  label: string;
  consumed: number;
  target: number;
  unit: string;
  /** Fill color when not over target — default 'primary' matches every
   * existing call site's look exactly (old behavior, unchanged). */
  variant?: ProgressBarVariant;
  /** 8px (default) or 6px track height. */
  thickness?: ProgressBarThickness;
};

const THICKNESS_PX: Record<ProgressBarThickness, number> = { regular: 8, thin: 6 };

export function ProgressBar({ label, consumed, target, unit, variant = 'primary', thickness = 'regular' }: ProgressBarProps) {
  const theme = useTheme();
  const { widthPercent, isOver } = computeProgressRatio(consumed, target);
  const fillColor = isOver ? theme.danger : theme[variant];

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <ThemedText type="caption" style={styles.labelText}>
          {label}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numeric>
          {consumed} / {target} {unit}
        </ThemedText>
      </View>
      <View style={[styles.track, { backgroundColor: theme.muted, height: THICKNESS_PX[thickness] }]}>
        <View style={[styles.fill, { width: `${widthPercent}%`, backgroundColor: fillColor }]} />
      </View>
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
  labelText: {
    fontWeight: '600',
  },
  track: {
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});

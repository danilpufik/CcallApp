import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { computeProgressRatio, resolveFillColorKey, type ProgressBarVariant } from './progress-ratio';

type ProgressBarThickness = 'regular' | 'thin';

const THICKNESS_PX: Record<ProgressBarThickness, number> = { regular: 8, thin: 6 };

type ProgressTrackProps = {
  widthPercent: number;
  color: string;
  thickness?: ProgressBarThickness;
};

/** The bare track + fill, no label — used where a caller builds its own
 * label layout around it (e.g. the "Today" hero card). */
export function ProgressTrack({ widthPercent, color, thickness = 'regular' }: ProgressTrackProps) {
  const theme = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: theme.muted, height: THICKNESS_PX[thickness] }]}>
      <View style={[styles.fill, { width: `${widthPercent}%`, backgroundColor: color }]} />
    </View>
  );
}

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
  /** `false` turns off the automatic red fill when consumed > target — the
   * bar keeps its `variant` color instead (still clamped to 100% width). */
  overTargetDanger?: boolean;
  /** `false` hides the label row above the track, leaving just the track
   * itself (the label text is still built, just not rendered). */
  showLabel?: boolean;
};

export function ProgressBar({
  label,
  consumed,
  target,
  unit,
  variant = 'primary',
  thickness = 'regular',
  overTargetDanger = true,
  showLabel = true,
}: ProgressBarProps) {
  const theme = useTheme();
  const { widthPercent, isOver } = computeProgressRatio(consumed, target);
  const fillColor = theme[resolveFillColorKey(variant, isOver, overTargetDanger)];

  return (
    <View style={styles.container}>
      {showLabel ? (
        <View style={styles.labelRow}>
          <ThemedText type="caption" style={styles.labelText}>
            {label}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numeric>
            {consumed} / {target} {unit}
          </ThemedText>
        </View>
      ) : null}
      <ProgressTrack widthPercent={widthPercent} color={fillColor} thickness={thickness} />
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

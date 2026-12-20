import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Duration, resolveDuration } from '@/constants/motion';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { safeNumber } from '@/lib/safe-number';

import { computeProgressRatio, resolveFillColorKey, type ProgressBarVariant } from './progress-ratio';

type ProgressBarThickness = 'regular' | 'thin';

const THICKNESS_PX: Record<ProgressBarThickness, number> = { regular: 8, thin: 6 };

type ProgressTrackProps = {
  widthPercent: number;
  color: string;
  thickness?: ProgressBarThickness;
  /** Track background — defaults to `theme.muted` (every existing call
   * site's look, unchanged). The macro bars on "Сьогодні" pass a macro's own
   * `*Soft` token instead, so the track itself reads as "this macro's lane"
   * even at 0%, rather than a neutral gray groove. */
  trackColor?: string;
};

/** The bare track + fill, no label — used where a caller builds its own
 * label layout around it (e.g. the "Today" hero card). The fill's width
 * eases toward `widthPercent` whenever it changes — including the very
 * first render, which fills in from empty rather than appearing pre-filled.
 * The fill's color is applied directly (no transition — an instant color
 * swap at the moment the bar crosses over target reads clearly as "you're
 * over now", a fade there would only blur that signal). */
export function ProgressTrack({ widthPercent, color, thickness = 'regular', trackColor }: ProgressTrackProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const width = useSharedValue(0);

  useEffect(() => {
    const ms = resolveDuration(Duration.slow, reduceMotion);
    if (ms <= 0) {
      width.set(widthPercent);
    } else {
      width.set(withTiming(widthPercent, { duration: ms, easing: Easing.out(Easing.cubic) }));
    }
  }, [widthPercent, reduceMotion, width]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${safeNumber(width.get())}%`,
  }));

  return (
    <View style={[styles.track, { backgroundColor: trackColor ?? theme.muted, height: THICKNESS_PX[thickness] }]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, animatedStyle]} />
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
    ...interFont(600),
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

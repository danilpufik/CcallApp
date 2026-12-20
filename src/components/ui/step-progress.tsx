import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Duration, resolveDuration } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { segmentFill } from '@/features/onboarding/step-progress-fill';
import { useTheme } from '@/hooks/use-theme';

const SEGMENT_HEIGHT = 4;
const SEGMENT_GAP = 6;

function Segment({ target, animate }: { target: number; animate: boolean }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const fill = useSharedValue(animate ? 0 : target);

  useEffect(() => {
    if (!animate) {
      fill.set(target);
      return;
    }
    const ms = resolveDuration(Duration.base, reduceMotion);
    fill.set(ms <= 0 ? target : withTiming(target, { duration: ms, easing: Easing.out(Easing.cubic) }));
    // Only the newly-reached step should play its fill-in — intentionally
    // excluding `target`/`reduceMotion` from deps so a later re-render of
    // this same mounted segment never replays it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, fill]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));

  return (
    <View style={[styles.track, { backgroundColor: theme.border }]}>
      <Animated.View style={[styles.fill, { backgroundColor: theme.primary }, fillStyle]} />
    </View>
  );
}

type StepProgressProps = {
  current: number;
  total: number;
};

/** Segmented step indicator for onboarding — flat bars (not a single
 * continuous track), the current one's fill animating in on this step's
 * first mount, past ones already solid, future ones empty. */
export function StepProgress({ current, total }: StepProgressProps) {
  const { t } = useTranslation();
  const label = t('common.stepProgress', { step: current, totalSteps: total });

  return (
    <View style={styles.container}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <View
        style={styles.row}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        accessibilityValue={{ min: 1, max: total, now: current }}>
        {Array.from({ length: total }, (_, index) => (
          <Segment key={index} target={segmentFill(index, current)} animate={index === current - 1} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    // Grows to fill the remaining width when placed beside a `BackButton` in a
    // row (steps 2-4); in a column (steps 1 and 5) there is no spare height, so
    // this is a no-op there.
    flexGrow: 1,
    flexShrink: 1,
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    gap: SEGMENT_GAP,
  },
  track: {
    flex: 1,
    height: SEGMENT_HEIGHT,
    borderRadius: SEGMENT_HEIGHT / 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});

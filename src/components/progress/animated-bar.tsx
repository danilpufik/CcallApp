import { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Rect } from 'react-native-svg';

import { Duration, resolveDuration } from '@/constants/motion';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** The subset of a bar's geometry this needs — `CaloriesBarChart`'s
 * `BarChartBar` and `WeightBarsChart`'s `WeightBar` both satisfy this
 * structurally (extra fields like `isOver` are simply ignored). */
export type AnimatedBarGeometry = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type AnimatedBarProps = {
  bar: AnimatedBarGeometry;
  fill: string;
  fillOpacity: number;
  delayMs: number;
  reduceMotion: boolean;
};

/** Grows a single SVG bar from its baseline (height 0) up to its full
 * height, starting `delayMs` after mount/dataset-change — staggered per
 * bar so a row of bars fills in left-to-right rather than popping in at
 * once. Shared by `CaloriesBarChart` and `WeightBarsChart` — behavior/look
 * here must stay exactly as it was when this lived only in
 * `CaloriesBarChart`. */
export function AnimatedBar({ bar, fill, fillOpacity, delayMs, reduceMotion }: AnimatedBarProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    const ms = resolveDuration(Duration.chart, reduceMotion);
    if (ms <= 0) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(withDelay(delayMs, withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) })));
  }, [bar.height, bar.y, delayMs, reduceMotion, progress]);

  const animatedProps = useAnimatedProps(() => {
    const height = bar.height * progress.get();
    return { height, y: bar.y + bar.height - height };
  });

  return (
    <AnimatedRect x={bar.x} width={bar.width} fill={fill} fillOpacity={fillOpacity} rx={Math.min(9, bar.width / 2)} animatedProps={animatedProps} />
  );
}

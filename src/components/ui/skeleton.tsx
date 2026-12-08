import { useEffect } from 'react';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Duration, resolveDuration } from '@/constants/motion';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

/** A loading placeholder block — a `theme.border`-colored rectangle that
 * softly pulses opacity on a loop. Reduce motion collapses it to a static
 * fully-opaque block instead of a slowed-down pulse (same
 * `resolveDuration`-gated pattern as the chart animations). */
export function Skeleton({ width = '100%', height = 16, style }: SkeletonProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    const ms = resolveDuration(Duration.slow, reduceMotion);
    if (ms <= 0) {
      opacity.set(1);
      return;
    }
    opacity.set(withRepeat(withTiming(0.4, { duration: ms, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [reduceMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      style={[{ width, height, backgroundColor: theme.border, borderRadius: Radius.sm }, animatedStyle, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

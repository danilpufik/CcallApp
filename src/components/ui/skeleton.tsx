import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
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

const PULSE_OPACITY = 0.4;

/** A loading placeholder block — a `theme.border`-colored rectangle that
 * softly pulses opacity on a loop. Reduce motion collapses it to a static
 * fully-opaque block instead of a slowed-down pulse (same
 * `resolveDuration`-gated pattern as the chart animations). The pulse itself
 * only runs while the screen is focused and the app is foregrounded — same
 * `useIsFocused` + `AppState` rule as `ScreenGlow`, so a skeleton scrolled
 * away from (or the app backgrounded) never keeps an animation looping. */
export function Skeleton({ width = '100%', height = 16, style }: SkeletonProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const isFocused = useIsFocused();
  const opacity = useSharedValue(1);

  useEffect(() => {
    const ms = resolveDuration(Duration.slow, reduceMotion);

    function shouldPulse() {
      return ms > 0 && isFocused && AppState.currentState === 'active';
    }

    function start() {
      opacity.set(withRepeat(withTiming(PULSE_OPACITY, { duration: ms, easing: Easing.inOut(Easing.ease) }), -1, true));
    }

    function stop() {
      opacity.set(withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }));
    }

    if (shouldPulse()) {
      start();
    } else {
      stop();
    }

    const subscription = AppState.addEventListener('change', () => {
      if (shouldPulse()) {
        start();
      } else {
        stop();
      }
    });
    return () => subscription.remove();
  }, [reduceMotion, isFocused, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      style={[{ width, height, backgroundColor: theme.border, borderRadius: Radius.sm }, animatedStyle, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

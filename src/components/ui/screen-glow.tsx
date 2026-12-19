import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Defs, RadialGradient, Rect, Svg, Stop } from 'react-native-svg';

import { GLOW_BREATH_MS, GLOW_BREATH_RANGE } from '@/constants/motion';
import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';
import { useTheme } from '@/hooks/use-theme';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

const RADIUS_RATIO = 1.1;
const DARK_OPACITY = 0.26;
const LIGHT_OPACITY = 0.2;

type ScreenGlowProps = {
  /** Center x/y as a fraction of the window's width/height — defaults put
   * the glow high and roughly centered, the same "light from above" shape
   * every redesigned screen shares. */
  cx?: number;
  cy?: number;
};

/** A soft, purely decorative radial glow behind a screen's content — same
 * `react-native-svg` radial-gradient technique as the welcome screen's own
 * `WelcomeGlow` (kept separate: the welcome screen itself is out of scope
 * for this redesign). Idly "breathes" (opacity drifts a little) while the
 * screen is focused and the app is in the foreground; holds still under
 * reduce-motion or whenever neither of those is true — a screen scrolled
 * away from, or the app backgrounded, never keeps an animation looping. */
export function ScreenGlow({ cx = 0.5, cy = 0.08 }: ScreenGlowProps) {
  const { width, height } = useWindowDimensions();
  const theme = useTheme();
  const colorScheme = useEffectiveColorScheme();
  const reduceMotion = useReducedMotion();
  const isFocused = useIsFocused();
  const baseOpacity = colorScheme === 'dark' ? DARK_OPACITY : LIGHT_OPACITY;
  const opacity = useSharedValue(baseOpacity);

  useEffect(() => {
    function shouldBreathe() {
      return isFocused && !reduceMotion && AppState.currentState === 'active';
    }

    function start() {
      opacity.set(
        withRepeat(
          withTiming(baseOpacity + GLOW_BREATH_RANGE, { duration: GLOW_BREATH_MS / 2, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        )
      );
    }

    function stop() {
      opacity.set(withTiming(baseOpacity, { duration: 400, easing: Easing.out(Easing.cubic) }));
    }

    if (shouldBreathe()) {
      start();
    } else {
      stop();
    }

    const subscription = AppState.addEventListener('change', () => {
      if (shouldBreathe()) {
        start();
      } else {
        stop();
      }
    });
    return () => subscription.remove();
  }, [isFocused, reduceMotion, baseOpacity, opacity]);

  const animatedProps = useAnimatedProps(() => ({
    fillOpacity: opacity.get(),
  }));

  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width={width}
      height={height}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient id="screenGlow" cx={width * cx} cy={height * cy} r={Math.max(width, height) * RADIUS_RATIO} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={theme.primary} stopOpacity={1} />
          <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <AnimatedRect x={0} y={0} width={width} height={height} fill="url(#screenGlow)" animatedProps={animatedProps} />
    </Svg>
  );
}

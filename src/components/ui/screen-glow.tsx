import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Defs, RadialGradient, Rect, Svg, Stop } from 'react-native-svg';

import { GLOW_BREATH_MS, GLOW_BREATH_RANGE } from '@/constants/motion';
import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';
import { useTheme } from '@/hooks/use-theme';

// Scaled off `width`, not `max(width, height)` — on a typical phone the
// gradient's 0%-opacity edge then lands around 55-60% down the screen
// (matches the D8 mockup's "dark lower half"), instead of washing the
// entire screen in the glow color.
const RADIUS_RATIO = 1.1;
// Lowered from 0.26/0.2 — at the gradient's dead center (its highest
// possible local opacity), `textSecondary` over the breathing peak
// (`* (1 + GLOW_BREATH_RANGE)`) must still clear the 4.5:1 WCAG AA
// threshold; these values clear it with a margin (~4.9:1 dark, ~4.6:1
// light) rather than landing right at the edge of passing.
const DARK_OPACITY = 0.22;
const LIGHT_OPACITY = 0.15;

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
 * away from, or the app backgrounded, never keeps an animation looping.
 *
 * The `Svg` itself is drawn exactly once (static gradient, `fillOpacity={1}`
 * — `react-native-svg` rasterizes it on the CPU via Core Graphics on iOS, so
 * re-issuing that draw every frame is what was costing most of a long
 * scroll's frame budget). Only the wrapping `Animated.View`'s `opacity`
 * breathes, which is a plain GPU compositing property — no SVG repaint. */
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
          withTiming(baseOpacity * (1 + GLOW_BREATH_RANGE), { duration: GLOW_BREATH_MS / 2, easing: Easing.inOut(Easing.sin) }),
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

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, containerStyle]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      shouldRasterizeIOS
      renderToHardwareTextureAndroid>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="screenGlow" cx={width * cx} cy={height * cy} r={width * RADIUS_RATIO} gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor={theme.primary} stopOpacity={1} />
            <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#screenGlow)" fillOpacity={1} />
      </Svg>
    </Animated.View>
  );
}

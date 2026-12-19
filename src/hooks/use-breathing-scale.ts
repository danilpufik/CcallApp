import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { Easing, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

/** A `1 → peak → 1` idle loop (e.g. a "living" streak flame) — runs only
 * while `active` is true, the screen is focused, the app is foregrounded,
 * and reduce-motion is off; otherwise eases back to `1` and stays there.
 * Shared by `StreakBadge` and the achievements screen's big flame so both
 * follow the exact same "is this worth animating right now" rule. */
export function useBreathingScale(active: boolean, peak: number, halfDurationMs: number): SharedValue<number> {
  const reduceMotion = useReducedMotion();
  const isFocused = useIsFocused();
  const scale = useSharedValue(1);

  useEffect(() => {
    function shouldBreathe() {
      return active && isFocused && !reduceMotion && AppState.currentState === 'active';
    }

    function start() {
      scale.set(withRepeat(withTiming(peak, { duration: halfDurationMs, easing: Easing.inOut(Easing.sin) }), -1, true));
    }

    function stop() {
      scale.set(withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }));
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
  }, [active, isFocused, reduceMotion, peak, halfDurationMs, scale]);

  return scale;
}

import { useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Duration, resolveDuration } from '@/constants/motion';
import { resolveStickyVisible } from '@/lib/scroll-hide';

const HIDE_TRANSLATE_Y = 80;

/** Drives a sticky CTA button's hide-on-scroll-down / return-on-scroll-up
 * behaviour. `onScroll` goes on the screen's main `ScrollView`; `style`
 * goes on the button's own wrapper (its first appearance is a separate,
 * one-shot `entering` animation on a parent wrapper — this hook only
 * owns the ongoing scroll-driven show/hide after that).
 *
 * `onScroll` is a plain JS-thread handler on purpose (not
 * `useAnimatedScrollHandler`): the worklet version hard-crashed the app on
 * iOS (Expo Go, Reanimated 4 + Fabric) on the first downward scroll. Scroll
 * events here only need to flip a boolean a few times per gesture, so the
 * JS thread is plenty; the show/hide animation itself still runs on the UI
 * thread via `withTiming`. */
export function useStickyButtonMotion() {
  const reduceMotion = useReducedMotion();
  const visible = useSharedValue(1);
  const lastY = useRef(0);
  const isVisible = useRef(true);

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const currentY = event.nativeEvent.contentOffset.y;
    const next = resolveStickyVisible(lastY.current, currentY, isVisible.current);
    if (next !== isVisible.current) {
      isVisible.current = next;
      const ms = resolveDuration(Duration.base, reduceMotion);
      visible.set(ms <= 0 ? (next ? 1 : 0) : withTiming(next ? 1 : 0, { duration: ms }));
    }
    lastY.current = currentY;
  }

  const style = useAnimatedStyle(() => ({
    opacity: visible.get(),
    transform: [{ translateY: (1 - visible.get()) * HIDE_TRANSLATE_Y }],
  }));

  return { onScroll, style };
}

import { useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Duration, resolveDuration } from '@/constants/motion';
import { resolveStickyVisible } from '@/lib/scroll-hide';

const HIDE_TRANSLATE_Y = 80;

/** Drives a sticky CTA button's hide-on-scroll-down / return-on-scroll-up
 * behaviour. `onScroll` goes on the screen's main `ScrollView`; `style`
 * goes on the button's own wrapper (its first appearance is a separate,
 * one-shot `entering` animation on that same wrapper — this hook only
 * owns the ongoing scroll-driven show/hide after that). */
export function useStickyButtonMotion() {
  const reduceMotion = useReducedMotion();
  const visible = useSharedValue(1);
  const lastY = useSharedValue(0);
  const isVisible = useSharedValue(true);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const currentY = event.contentOffset.y;
      const next = resolveStickyVisible(lastY.get(), currentY, isVisible.get());
      if (next !== isVisible.get()) {
        isVisible.set(next);
        const ms = resolveDuration(Duration.base, reduceMotion);
        visible.set(ms <= 0 ? (next ? 1 : 0) : withTiming(next ? 1 : 0, { duration: ms }));
      }
      lastY.set(currentY);
    },
  });

  const style = useAnimatedStyle(() => ({
    opacity: visible.get(),
    transform: [{ translateY: (1 - visible.get()) * HIDE_TRANSLATE_Y }],
  }));

  return { onScroll, style };
}

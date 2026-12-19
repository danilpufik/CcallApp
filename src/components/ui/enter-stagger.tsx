import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useReducedMotion } from 'react-native-reanimated';

import { Duration, ENTER_OFFSET, staggerDelay } from '@/constants/motion';

type EnterStaggerProps = PropsWithChildren<{
  /** Position in the screen's own top-to-bottom section order — capped and
   * zeroed by `staggerDelay` (see `constants/motion.ts`). */
  index: number;
  style?: StyleProp<ViewStyle>;
}>;

/** Fades a screen section up into place, staggered by its `index` — used
 * for the "Сьогодні"/"Прогрес"/"Кухня"/"Профіль"/"Досягнення" cascade.
 * Reanimated's `entering` only ever fires on this `Animated.View`'s own
 * first mount, never on a later re-render — so as long as the section
 * stays mounted once its data has loaded, this naturally plays once per
 * screen visit and never replays on refocus or a background refetch. */
export function EnterStagger({ index, style, children }: EnterStaggerProps) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View
      style={style}
      entering={FadeInDown.duration(Duration.slow)
        .delay(staggerDelay(index, reduceMotion))
        .withInitialValues({ opacity: 0, transform: [{ translateY: ENTER_OFFSET }] })
        .reduceMotion(ReduceMotion.System)}>
      {children}
    </Animated.View>
  );
}

import { useEffect, useRef } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { Duration, SHAKE_OFFSET } from '@/constants/motion';
import { haptic } from '@/lib/haptics';

/**
 * Shared field-validation shake (`AuthField`, `NumberField`): fires once,
 * on the transition from no error to an error, never on every re-render
 * while the error stays shown. Two reversals (±`SHAKE_OFFSET`px), settling
 * back to 0, inside `Duration.slow` total. The haptic fires regardless of
 * reduce-motion — only the visual shake collapses to a static end state. */
export function useShakeOnError(hasError: boolean) {
  const reduceMotion = useReducedMotion();
  const offsetX = useSharedValue(0);
  const wasError = useRef(hasError);

  useEffect(() => {
    if (hasError && !wasError.current) {
      haptic.error();
      if (!reduceMotion) {
        offsetX.set(
          withSequence(
            withTiming(-SHAKE_OFFSET, { duration: Duration.slow / 6 }),
            withTiming(SHAKE_OFFSET, { duration: Duration.slow / 3 }),
            withTiming(-SHAKE_OFFSET, { duration: Duration.slow / 3 }),
            withTiming(0, { duration: Duration.slow / 6 })
          )
        );
      }
    }
    wasError.current = hasError;
  }, [hasError, reduceMotion, offsetX]);

  return useAnimatedStyle(() => ({ transform: [{ translateX: offsetX.get() }] }));
}

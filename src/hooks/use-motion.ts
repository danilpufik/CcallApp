import { Easing, useReducedMotion } from 'react-native-reanimated';

import { resolveDuration } from '@/constants/motion';

/** Thin wrapper over Reanimated's own `useReducedMotion` (which also
 * tracks web's `prefers-reduced-motion`) + this app's shared easing curves. */
export function useMotion() {
  const reduceMotion = useReducedMotion();
  return {
    reduceMotion,
    duration: (ms: number) => resolveDuration(ms, reduceMotion),
    /** Appearing, filling, growing. */
    easeOut: Easing.out(Easing.cubic),
    /** Moving from one place to another. */
    easeInOut: Easing.inOut(Easing.cubic),
  };
}

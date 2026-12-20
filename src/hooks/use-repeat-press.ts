import { useEffect, useRef } from 'react';

import { haptic } from '@/lib/haptics';
import { nextRepeatDelayMs, REPEAT_INITIAL_DELAY_MS, shouldFireHaptic } from '@/lib/repeat-press-timing';

/**
 * Press-and-hold repeat for a "+/-" stepper button: a tap fires `onTick`
 * once immediately (`onPressIn`), holding keeps firing it on the curve
 * `repeat-press-timing.ts` defines. Plain `setTimeout` chain — no
 * Reanimated worklets in the loop, per this redesign's motion rules.
 * `disabled` cancels any run in progress (and blocks a new one from
 * starting) the moment it flips true. */
export function useRepeatPress(onTick: () => void, disabled = false) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickCountRef = useRef(0);
  const lastHapticAtRef = useRef(0);
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  function clear() {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    tickCountRef.current = 0;
  }

  function fire() {
    tickCountRef.current += 1;
    const now = Date.now();
    if (shouldFireHaptic(lastHapticAtRef.current, now)) {
      lastHapticAtRef.current = now;
      haptic.selection();
    }
    onTickRef.current();
  }

  function scheduleNext(delay: number) {
    timeoutRef.current = setTimeout(() => {
      fire();
      scheduleNext(nextRepeatDelayMs(tickCountRef.current));
    }, delay);
  }

  function start() {
    if (disabled) {
      return;
    }
    clear();
    fire();
    scheduleNext(REPEAT_INITIAL_DELAY_MS);
  }

  function stop() {
    clear();
  }

  useEffect(() => {
    if (disabled) {
      clear();
    }
    return clear;
  }, [disabled]);

  return { onPressIn: start, onPressOut: stop };
}

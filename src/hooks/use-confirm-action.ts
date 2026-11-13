import { useEffect, useRef, useState } from 'react';

const CONFIRM_TIMEOUT_MS = 3000;

// Alert.alert() is a literal no-op on web — react-native-web's
// implementation is `static alert() {}` (confirmed in
// node_modules/react-native-web/dist/exports/Alert/index.js) — so any
// destructive action gated only by Alert.alert silently has NO confirmation
// at all on web. This is a timed two-step "press to arm, press again to
// confirm" gate that works identically on every platform instead.
export function useConfirmAction(action: () => void, timeoutMs: number = CONFIRM_TIMEOUT_MS): { armed: boolean; press: () => void } {
  const [armed, setArmed] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  function press() {
    if (armed) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      setArmed(false);
      action();
      return;
    }
    setArmed(true);
    timeoutRef.current = setTimeout(() => setArmed(false), timeoutMs);
  }

  return { armed, press };
}

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { getHapticsEnabled } from './haptics-store';

// expo-haptics actually has a real web fallback (Vibration API / an iOS
// Safari switch-click trick) — deliberately not used here: a PWA silently
// buzzing the phone on every tap doesn't fit "calm minimalism", and the
// task explicitly calls for haptics to stay native-only.
function enabled(): boolean {
  return Platform.OS !== 'web' && getHapticsEnabled();
}

// Each wrapper is fire-and-forget (never awaited at the call site) and
// never throws — haptic feedback is always optional sugar, never allowed
// to break the interaction it's attached to.
function safeCall(run: () => Promise<void>): void {
  if (!enabled()) {
    return;
  }
  try {
    run().catch(() => {});
  } catch {
    // Ignore — see module comment above.
  }
}

export const haptic = {
  /** Switching a segment/chip/option, a Stepper +/- step. */
  selection(): void {
    safeCall(() => Haptics.selectionAsync());
  },
  /** A light physical "tap" acknowledgment. */
  light(): void {
    safeCall(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
  /** A save/add/link succeeded (at the moment of local/optimistic acceptance). */
  success(): void {
    safeCall(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  },
  /** A two-tap confirmation just armed. */
  warning(): void {
    safeCall(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
  },
  /** A field just started showing a validation error. */
  error(): void {
    safeCall(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  },
};

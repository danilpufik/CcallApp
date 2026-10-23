import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type NotificationPermissionResult = 'granted' | 'denied' | 'unavailable';

/**
 * Not unit tested (unlike reminder-scheduler.ts) — there is nothing
 * worthwhile to inject here beyond what Platform.OS already decides, and
 * the real native calls can't run in Jest anyway. Verified against the
 * installed package: calling getAllScheduledNotificationsAsync/
 * scheduleNotificationAsync on web throws UnavailabilityError (no native
 * module registered there), so web is short-circuited before any native
 * call is attempted at all.
 */
export async function ensureNotificationPermission(): Promise<NotificationPermissionResult> {
  if (Platform.OS === 'web') {
    return 'unavailable';
  }
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return 'granted';
    }
    if (!current.canAskAgain) {
      return 'denied';
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted ? 'granted' : 'denied';
  } catch {
    // A platform/simulator without real notification support (or any other
    // unexpected native failure) — treat the same as "can't use this here".
    return 'unavailable';
  }
}

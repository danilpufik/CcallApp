// Pure message-selection logic for the two destructive settings.tsx actions
// (sign out, delete account) — extracted so the "do we need to confirm, and
// with which message(s)" decision is unit-testable without rendering
// anything. See use-confirm-action.ts for the actual two-tap gate these
// drive.

export interface SignOutConfirmResult {
  needsConfirm: boolean;
  baseKey: 'settings.signOutConfirmMessage' | null;
  showUnsynced: boolean;
}

/**
 * Anonymous: always confirm (signing out loses the whole anonymous
 * account), plus the unsynced warning if anything is still queued.
 * Registered: no base warning (signing back in is always possible) —
 * confirm ONLY when there's something unsynced that would be lost.
 */
export function signOutConfirm({ isAnonymous, pendingCount }: { isAnonymous: boolean; pendingCount: number }): SignOutConfirmResult {
  const showUnsynced = pendingCount > 0;
  if (isAnonymous) {
    return { needsConfirm: true, baseKey: 'settings.signOutConfirmMessage', showUnsynced };
  }
  return { needsConfirm: showUnsynced, baseKey: null, showUnsynced };
}

export interface DeleteAccountConfirmResult {
  baseKey: 'settings.deleteAccountConfirmMessage';
  showUnsynced: boolean;
}

/** Deleting always needs confirmation; the unsynced warning is appended
 * whenever something is still queued. */
export function deleteAccountConfirm({ pendingCount }: { pendingCount: number }): DeleteAccountConfirmResult {
  return { baseKey: 'settings.deleteAccountConfirmMessage', showUnsynced: pendingCount > 0 };
}

import { deleteAccountConfirm, signOutConfirm } from './confirm-messages';

describe('signOutConfirm', () => {
  it('anonymous, no pending changes: confirms, with the base message, no unsynced warning', () => {
    expect(signOutConfirm({ isAnonymous: true, pendingCount: 0 })).toEqual({
      needsConfirm: true,
      baseKey: 'settings.signOutConfirmMessage',
      showUnsynced: false,
    });
  });

  it('anonymous, with pending changes: confirms, base message + unsynced warning', () => {
    expect(signOutConfirm({ isAnonymous: true, pendingCount: 3 })).toEqual({
      needsConfirm: true,
      baseKey: 'settings.signOutConfirmMessage',
      showUnsynced: true,
    });
  });

  it('registered, no pending changes: no confirmation needed at all', () => {
    expect(signOutConfirm({ isAnonymous: false, pendingCount: 0 })).toEqual({
      needsConfirm: false,
      baseKey: null,
      showUnsynced: false,
    });
  });

  it('registered, with pending changes: confirms, no base message, unsynced warning only', () => {
    expect(signOutConfirm({ isAnonymous: false, pendingCount: 1 })).toEqual({
      needsConfirm: true,
      baseKey: null,
      showUnsynced: true,
    });
  });

  it('registered: pendingCount boundary 0 vs 1', () => {
    expect(signOutConfirm({ isAnonymous: false, pendingCount: 0 }).needsConfirm).toBe(false);
    expect(signOutConfirm({ isAnonymous: false, pendingCount: 1 }).needsConfirm).toBe(true);
  });
});

describe('deleteAccountConfirm', () => {
  it('always carries the base message', () => {
    expect(deleteAccountConfirm({ pendingCount: 0 }).baseKey).toBe('settings.deleteAccountConfirmMessage');
    expect(deleteAccountConfirm({ pendingCount: 5 }).baseKey).toBe('settings.deleteAccountConfirmMessage');
  });

  it('shows the unsynced warning only when pendingCount > 0', () => {
    expect(deleteAccountConfirm({ pendingCount: 0 }).showUnsynced).toBe(false);
    expect(deleteAccountConfirm({ pendingCount: 1 }).showUnsynced).toBe(true);
  });
});

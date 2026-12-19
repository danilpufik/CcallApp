import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearSeenAchievements, loadSeenAchievements, saveSeenAchievements } from './seen-achievements-store';

// The package's own officially documented jest mock (plain CJS, no default
// export — a static import's interop doesn't apply, and jest.mock()'s
// factory runs before import hoisting anyway, so `require` is the
// documented way to reference it here, not a workaround).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('loadSeenAchievements', () => {
  it('returns an empty array when nothing has been saved yet', async () => {
    expect(await loadSeenAchievements('u1')).toEqual([]);
  });
});

describe('saveSeenAchievements / loadSeenAchievements round-trip', () => {
  it('saves and reads back the same ids for a user', async () => {
    await saveSeenAchievements('u1', ['first-log', 'streak3']);
    expect(await loadSeenAchievements('u1')).toEqual(['first-log', 'streak3']);
  });

  it('isolates different users from each other', async () => {
    await saveSeenAchievements('user-a', ['a']);
    await saveSeenAchievements('user-b', ['b']);
    expect(await loadSeenAchievements('user-a')).toEqual(['a']);
    expect(await loadSeenAchievements('user-b')).toEqual(['b']);
  });

  it('overwrites a user entirely on a later save (the screen always passes the full current set)', async () => {
    await saveSeenAchievements('u1', ['a', 'b']);
    await saveSeenAchievements('u1', ['a']);
    expect(await loadSeenAchievements('u1')).toEqual(['a']);
  });
});

describe('garbage in storage', () => {
  it('treats malformed JSON as empty rather than throwing', async () => {
    await AsyncStorage.setItem('achievements-seen-v1', 'not json');
    expect(await loadSeenAchievements('u1')).toEqual([]);
  });

  it('treats a wrong-shaped document (not an object) as empty', async () => {
    await AsyncStorage.setItem('achievements-seen-v1', JSON.stringify('a string, not a map'));
    expect(await loadSeenAchievements('u1')).toEqual([]);
  });

  it('drops a user whose value is not a string array', async () => {
    await AsyncStorage.setItem('achievements-seen-v1', JSON.stringify({ u1: [1, 2, 3], u2: ['valid'] }));
    expect(await loadSeenAchievements('u1')).toEqual([]);
    expect(await loadSeenAchievements('u2')).toEqual(['valid']);
  });
});

describe('concurrent saves to different users do not lose each other (serialized writes)', () => {
  it('both saves are preserved even when fired back-to-back without awaiting the first', async () => {
    const saveA = saveSeenAchievements('user-a', ['x']);
    const saveB = saveSeenAchievements('user-b', ['y']);
    await Promise.all([saveA, saveB]);

    expect(await loadSeenAchievements('user-a')).toEqual(['x']);
    expect(await loadSeenAchievements('user-b')).toEqual(['y']);
  });
});

describe('clearSeenAchievements', () => {
  it('wipes all users', async () => {
    await saveSeenAchievements('u1', ['a']);
    await saveSeenAchievements('u2', ['b']);
    await clearSeenAchievements();
    expect(await loadSeenAchievements('u1')).toEqual([]);
    expect(await loadSeenAchievements('u2')).toEqual([]);
  });

  it('does not throw when AsyncStorage.removeItem rejects', async () => {
    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
    await expect(clearSeenAchievements()).resolves.toBeUndefined();
  });
});

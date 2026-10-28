import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearShoppingChecked, loadChecked, saveChecked } from './checked-store';

// The package's own officially documented jest mock (plain CJS, no default
// export — a static import's interop doesn't apply, and jest.mock()'s
// factory runs before import hoisting anyway, so `require` is the
// documented way to reference it here, not a workaround).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('loadChecked', () => {
  it('returns an empty array when nothing has been saved yet', async () => {
    expect(await loadChecked('u1', '2026-10-19')).toEqual([]);
  });
});

describe('saveChecked / loadChecked round-trip', () => {
  it('saves and reads back the same keys for a user+week', async () => {
    await saveChecked('u1', '2026-10-19', ['flour|g', 'egg|piece']);
    expect(await loadChecked('u1', '2026-10-19')).toEqual(['flour|g', 'egg|piece']);
  });

  it('keeps different weeks for the same user independent', async () => {
    await saveChecked('u1', '2026-10-19', ['a']);
    await saveChecked('u1', '2026-10-26', ['b']);
    expect(await loadChecked('u1', '2026-10-19')).toEqual(['a']);
    expect(await loadChecked('u1', '2026-10-26')).toEqual(['b']);
  });

  it('isolates different users from each other', async () => {
    await saveChecked('user-a', '2026-10-19', ['a']);
    await saveChecked('user-b', '2026-10-19', ['b']);
    expect(await loadChecked('user-a', '2026-10-19')).toEqual(['a']);
    expect(await loadChecked('user-b', '2026-10-19')).toEqual(['b']);
  });

  it('overwrites a week entirely on a later save (the screen always passes the full current set)', async () => {
    await saveChecked('u1', '2026-10-19', ['a', 'b']);
    await saveChecked('u1', '2026-10-19', ['a']);
    expect(await loadChecked('u1', '2026-10-19')).toEqual(['a']);
  });
});

describe('garbage in storage', () => {
  it('treats malformed JSON as empty rather than throwing', async () => {
    await AsyncStorage.setItem('shopping-checked-v1', 'not json');
    expect(await loadChecked('u1', '2026-10-19')).toEqual([]);
  });

  it('treats a wrong-shaped document (not an object) as empty', async () => {
    await AsyncStorage.setItem('shopping-checked-v1', JSON.stringify('a string, not a map'));
    expect(await loadChecked('u1', '2026-10-19')).toEqual([]);
  });

  it('drops a week whose value is not a string array, keeping other valid weeks', async () => {
    await AsyncStorage.setItem(
      'shopping-checked-v1',
      JSON.stringify({ u1: { '2026-10-19': [1, 2, 3], '2026-10-26': ['valid'] } })
    );
    expect(await loadChecked('u1', '2026-10-19')).toEqual([]);
    expect(await loadChecked('u1', '2026-10-26')).toEqual(['valid']);
  });
});

describe('trimming to the 8 most recent weeks per user', () => {
  it('drops the oldest week once a 9th week is saved', async () => {
    const weeks = ['2026-08-24', '2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05', '2026-10-12'];
    for (const week of weeks) {
      await saveChecked('u1', week, [week]);
    }
    // All 8 present so far.
    for (const week of weeks) {
      expect(await loadChecked('u1', week)).toEqual([week]);
    }
    // A 9th week pushes out the oldest (2026-08-24).
    await saveChecked('u1', '2026-10-19', ['2026-10-19']);
    expect(await loadChecked('u1', '2026-08-24')).toEqual([]);
    expect(await loadChecked('u1', '2026-10-19')).toEqual(['2026-10-19']);
  });
});

describe('concurrent saves to different weeks do not lose each other (serialized writes)', () => {
  it('both saves are preserved even when fired back-to-back without awaiting the first', async () => {
    // Without serialization, both calls would read the same (empty) snapshot
    // before either writes, and the second write would overwrite the
    // first's change entirely — see checked-store.ts's `chain` comment.
    const saveA = saveChecked('u1', 'week-a', ['x']);
    const saveB = saveChecked('u1', 'week-b', ['y']);
    await Promise.all([saveA, saveB]);

    expect(await loadChecked('u1', 'week-a')).toEqual(['x']);
    expect(await loadChecked('u1', 'week-b')).toEqual(['y']);
  });
});

describe('clearShoppingChecked', () => {
  it('wipes all users and weeks', async () => {
    await saveChecked('u1', '2026-10-19', ['a']);
    await saveChecked('u2', '2026-10-19', ['b']);
    await clearShoppingChecked();
    expect(await loadChecked('u1', '2026-10-19')).toEqual([]);
    expect(await loadChecked('u2', '2026-10-19')).toEqual([]);
  });

  it('does not throw when AsyncStorage.removeItem rejects', async () => {
    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
    await expect(clearShoppingChecked()).resolves.toBeUndefined();
  });
});

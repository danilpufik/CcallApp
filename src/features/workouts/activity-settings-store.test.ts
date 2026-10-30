import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_ACTIVITY_SETTINGS } from './activity-settings';
import { clearActivitySettings, getActivitySettings, loadActivitySettings, setActivitySettings } from './activity-settings-store';

// The package's own officially documented jest mock (plain CJS, no default
// export — a static import's interop doesn't apply, and jest.mock()'s
// factory runs before import hoisting anyway, so `require` is the
// documented way to reference it here, not a workaround).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

beforeEach(async () => {
  await AsyncStorage.clear();
  // Each test starts from a fresh load so the module-level `settings`
  // variable doesn't leak a previous test's setActivitySettings() call.
  await loadActivitySettings();
});

describe('loadActivitySettings', () => {
  it('defaults to off/50% when nothing was ever saved', async () => {
    await loadActivitySettings();
    expect(getActivitySettings()).toEqual(DEFAULT_ACTIVITY_SETTINGS);
  });

  it('loads back a previously saved value', async () => {
    setActivitySettings({ addBurnedToLimit: true, limitShare: 1 });
    await loadActivitySettings();
    expect(getActivitySettings()).toEqual({ addBurnedToLimit: true, limitShare: 1 });
  });

  it('falls back to defaults for corrupt JSON in storage', async () => {
    await AsyncStorage.setItem('activity-settings-v1', 'not json');
    await loadActivitySettings();
    expect(getActivitySettings()).toEqual(DEFAULT_ACTIVITY_SETTINGS);
  });

  it('falls back to defaults for a wrong-shaped document', async () => {
    await AsyncStorage.setItem('activity-settings-v1', JSON.stringify(['not', 'an', 'object']));
    await loadActivitySettings();
    expect(getActivitySettings()).toEqual(DEFAULT_ACTIVITY_SETTINGS);
  });
});

describe('setActivitySettings', () => {
  it('updates the in-memory value immediately and persists it', async () => {
    setActivitySettings({ addBurnedToLimit: true, limitShare: 0.5 });
    expect(getActivitySettings()).toEqual({ addBurnedToLimit: true, limitShare: 0.5 });
    await loadActivitySettings(); // reads back what was written to AsyncStorage
    expect(getActivitySettings()).toEqual({ addBurnedToLimit: true, limitShare: 0.5 });
  });
});

describe('clearActivitySettings', () => {
  it('resets to defaults in memory and wipes storage', async () => {
    setActivitySettings({ addBurnedToLimit: true, limitShare: 1 });
    await clearActivitySettings();
    expect(getActivitySettings()).toEqual(DEFAULT_ACTIVITY_SETTINGS);
    await loadActivitySettings();
    expect(getActivitySettings()).toEqual(DEFAULT_ACTIVITY_SETTINGS);
  });
});

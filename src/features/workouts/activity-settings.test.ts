import { DEFAULT_ACTIVITY_SETTINGS, effectiveCalorieTarget, parseActivitySettings } from './activity-settings';

describe('parseActivitySettings', () => {
  it('returns the defaults for null/non-object input', () => {
    expect(parseActivitySettings(null)).toEqual(DEFAULT_ACTIVITY_SETTINGS);
    expect(parseActivitySettings('garbage')).toEqual(DEFAULT_ACTIVITY_SETTINGS);
    expect(parseActivitySettings(undefined)).toEqual(DEFAULT_ACTIVITY_SETTINGS);
  });

  it('parses a well-formed object', () => {
    expect(parseActivitySettings({ addBurnedToLimit: true, limitShare: 1 })).toEqual({ addBurnedToLimit: true, limitShare: 1 });
  });

  it('falls back to defaults when addBurnedToLimit is not a boolean', () => {
    expect(parseActivitySettings({ addBurnedToLimit: 'yes', limitShare: 1 })).toEqual({
      addBurnedToLimit: DEFAULT_ACTIVITY_SETTINGS.addBurnedToLimit,
      limitShare: 1,
    });
  });

  it('falls back to the default share when limitShare is not 0.5 or 1', () => {
    expect(parseActivitySettings({ addBurnedToLimit: true, limitShare: 0.75 })).toEqual({
      addBurnedToLimit: true,
      limitShare: DEFAULT_ACTIVITY_SETTINGS.limitShare,
    });
  });
});

describe('effectiveCalorieTarget', () => {
  it('returns the target unchanged when addBurnedToLimit is off', () => {
    expect(effectiveCalorieTarget(2000, 280, { addBurnedToLimit: false, limitShare: 1 })).toBe(2000);
  });

  it('adds 50% of burned calories when limitShare is 0.5', () => {
    expect(effectiveCalorieTarget(2000, 280, { addBurnedToLimit: true, limitShare: 0.5 })).toBe(2140);
  });

  it('adds 100% of burned calories when limitShare is 1', () => {
    expect(effectiveCalorieTarget(2000, 280, { addBurnedToLimit: true, limitShare: 1 })).toBe(2280);
  });

  it('returns the target unchanged when burned is 0, even with the toggle on', () => {
    expect(effectiveCalorieTarget(2000, 0, { addBurnedToLimit: true, limitShare: 1 })).toBe(2000);
  });

  it('rounds the added share once (fractional burned x share)', () => {
    // 281 * 0.5 = 140.5 -> round -> 141 (JS Math.round rounds .5 up)
    expect(effectiveCalorieTarget(2000, 281, { addBurnedToLimit: true, limitShare: 0.5 })).toBe(2141);
  });
});

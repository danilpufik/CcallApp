import { ACTIVITIES, getActivity, getActivityOrDefault } from './activities';

describe('ACTIVITIES', () => {
  it('has unique keys', () => {
    const keys = ACTIVITIES.map((activity) => activity.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('every MET value is greater than 1 (so MET-1 is always positive)', () => {
    for (const activity of ACTIVITIES) {
      expect(activity.met).toBeGreaterThan(1);
    }
  });

  it('includes an "other" fallback entry', () => {
    expect(ACTIVITIES.some((activity) => activity.key === 'other')).toBe(true);
  });
});

describe('getActivity', () => {
  it('returns the matching entry for a known key', () => {
    expect(getActivity('running')).toEqual({ key: 'running', met: 9.0 });
  });

  it('returns undefined for an unknown key', () => {
    expect(getActivity('parkour')).toBeUndefined();
  });
});

describe('getActivityOrDefault', () => {
  it('returns the matching entry for a known key', () => {
    expect(getActivityOrDefault('running')).toEqual({ key: 'running', met: 9.0 });
  });

  it("falls back to 'other' for an unknown key, never undefined", () => {
    expect(getActivityOrDefault('parkour')).toEqual(getActivity('other'));
  });
});

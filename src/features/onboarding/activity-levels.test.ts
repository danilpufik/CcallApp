import type { TFunction } from 'i18next';

import { getActivityLevelOptions } from './activity-levels';

describe('getActivityLevelOptions', () => {
  const t = ((key: string) => key) as TFunction;

  it('returns all 5 levels in ACTIVITY_LEVELS order with the correct keys', () => {
    expect(getActivityLevelOptions(t)).toEqual([
      { value: 'sedentary', label: 'activityLevels.sedentary.label', description: 'activityLevels.sedentary.description' },
      { value: 'light', label: 'activityLevels.light.label', description: 'activityLevels.light.description' },
      { value: 'moderate', label: 'activityLevels.moderate.label', description: 'activityLevels.moderate.description' },
      { value: 'active', label: 'activityLevels.active.label', description: 'activityLevels.active.description' },
      { value: 'very_active', label: 'activityLevels.veryActive.label', description: 'activityLevels.veryActive.description' },
    ]);
  });

  it('camelCases very_active to veryActive in the i18n key (the wave-2 bug class)', () => {
    const [veryActive] = getActivityLevelOptions(t).filter((option) => option.value === 'very_active');
    expect(veryActive.label).toBe('activityLevels.veryActive.label');
    expect(veryActive.label).not.toContain('very_active');
  });
});

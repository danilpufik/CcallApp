import type { TFunction } from 'i18next';

import { ACTIVITY_LEVELS, type ActivityLevel } from '@/lib/calorieMath';

export interface ActivityLevelOption {
  value: ActivityLevel;
  label: string;
  description: string;
}

export function getActivityLevelOptions(t: TFunction): ActivityLevelOption[] {
  return ACTIVITY_LEVELS.map((value) => {
    switch (value) {
      case 'sedentary':
        return { value, label: t('activityLevels.sedentary.label'), description: t('activityLevels.sedentary.description') };
      case 'light':
        return { value, label: t('activityLevels.light.label'), description: t('activityLevels.light.description') };
      case 'moderate':
        return { value, label: t('activityLevels.moderate.label'), description: t('activityLevels.moderate.description') };
      case 'active':
        return { value, label: t('activityLevels.active.label'), description: t('activityLevels.active.description') };
      case 'very_active':
        return {
          value,
          label: t('activityLevels.veryActive.label'),
          description: t('activityLevels.veryActive.description'),
        };
    }
  });
}

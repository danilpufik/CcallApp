import type { TFunction } from 'i18next';

import type { MealType } from './use-today-food-logs';

export interface MealTypeOption {
  value: MealType;
  label: string;
}

export function getMealTypeOptions(t: TFunction): MealTypeOption[] {
  return [
    { value: 'breakfast', label: t('foodLog.mealTypes.breakfast') },
    { value: 'lunch', label: t('foodLog.mealTypes.lunch') },
    { value: 'dinner', label: t('foodLog.mealTypes.dinner') },
    { value: 'snack', label: t('foodLog.mealTypes.snack') },
  ];
}

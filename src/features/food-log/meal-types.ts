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

const MEAL_TYPE_VALUES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** A route param is always `string | string[] | undefined` (never
 * necessarily one of the 4 real meal types) — this is the one place that
 * narrows it, falling back to `fallback` for anything else (missing, an
 * array, or garbage text). */
export function parseMealTypeParam(value: string | string[] | undefined, fallback: MealType): MealType {
  return typeof value === 'string' && MEAL_TYPE_VALUES.includes(value as MealType) ? (value as MealType) : fallback;
}

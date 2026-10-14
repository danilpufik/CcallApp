import type { TFunction } from 'i18next';

import { getMealTypeOptions } from './meal-types';

describe('getMealTypeOptions', () => {
  const t = ((key: string) => key) as TFunction;

  it('returns breakfast, lunch, dinner, snack in that order with the correct keys', () => {
    expect(getMealTypeOptions(t)).toEqual([
      { value: 'breakfast', label: 'foodLog.mealTypes.breakfast' },
      { value: 'lunch', label: 'foodLog.mealTypes.lunch' },
      { value: 'dinner', label: 'foodLog.mealTypes.dinner' },
      { value: 'snack', label: 'foodLog.mealTypes.snack' },
    ]);
  });
});

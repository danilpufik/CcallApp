import type { TFunction } from 'i18next';

import { getMealTypeOptions, parseMealTypeParam } from './meal-types';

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

describe('parseMealTypeParam', () => {
  it.each(['breakfast', 'lunch', 'dinner', 'snack'] as const)('accepts a valid meal type (%s)', (value) => {
    expect(parseMealTypeParam(value, 'snack')).toBe(value);
  });

  it('falls back for undefined', () => {
    expect(parseMealTypeParam(undefined, 'breakfast')).toBe('breakfast');
  });

  it('falls back for garbage text', () => {
    expect(parseMealTypeParam('brunch', 'lunch')).toBe('lunch');
  });

  it('falls back for an array (route params can be string[])', () => {
    expect(parseMealTypeParam(['breakfast', 'lunch'], 'dinner')).toBe('dinner');
  });
});

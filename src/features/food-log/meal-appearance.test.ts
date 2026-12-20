import { resolveMealAppearance } from './meal-appearance';
import type { MealType } from './use-today-food-logs';

describe('resolveMealAppearance', () => {
  it('maps breakfast to the carbs-soft icon circle', () => {
    expect(resolveMealAppearance('breakfast')).toEqual({
      softToken: 'carbsSoft',
      onSoftToken: 'onCarbsSoft',
      icon: { ios: 'sunrise.fill', android: 'wb_twilight', web: 'wb_twilight' },
      accentToken: 'carbs',
    });
  });

  it('maps lunch to the fat-soft icon circle', () => {
    expect(resolveMealAppearance('lunch')).toEqual({
      softToken: 'fatSoft',
      onSoftToken: 'onFatSoft',
      icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
      accentToken: 'fat',
    });
  });

  it('maps dinner to the protein-soft icon circle', () => {
    expect(resolveMealAppearance('dinner')).toEqual({
      softToken: 'proteinSoft',
      onSoftToken: 'onProteinSoft',
      icon: { ios: 'moon.fill', android: 'bedtime', web: 'bedtime' },
      accentToken: 'protein',
    });
  });

  it('maps snack to the primary-soft icon circle', () => {
    expect(resolveMealAppearance('snack')).toEqual({
      softToken: 'primarySoft',
      onSoftToken: 'onPrimarySoft',
      icon: { ios: 'carrot.fill', android: 'nutrition', web: 'nutrition' },
      accentToken: 'primary',
    });
  });

  it('falls back to a neutral circle for an unknown meal type', () => {
    expect(resolveMealAppearance('brunch' as MealType)).toEqual({
      softToken: 'primarySoft',
      onSoftToken: 'onPrimarySoft',
      icon: { ios: 'circle.fill', android: 'circle', web: 'circle' },
      accentToken: 'primary',
    });
  });
});

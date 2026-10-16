import { canSaveToMyFoods, findSavedFoodMatch, isAlreadySaved, roundTo1 } from './saved-food-match';
import type { SavedFood } from './use-saved-foods';

const SAVED: SavedFood = {
  id: 'a',
  user_id: 'u1',
  name: 'Oatmeal',
  brand: 'BrandX',
  barcode: '1234567890123',
  calories_per_100g: 380,
  protein_per_100g: 13,
  carbs_per_100g: 60,
  fat_per_100g: 7,
  is_custom: false,
  created_at: '2026-01-01T08:00:00.000Z',
};

describe('canSaveToMyFoods', () => {
  it('is false for null per100g', () => {
    expect(canSaveToMyFoods(null)).toBe(false);
  });

  it('is false when any value is missing', () => {
    expect(canSaveToMyFoods({ calories: 380, protein: null, carbs: 60, fat: 7 })).toBe(false);
  });

  it('is true when all four values are known', () => {
    expect(canSaveToMyFoods({ calories: 380, protein: 13, carbs: 60, fat: 7 })).toBe(true);
  });
});

describe('isAlreadySaved', () => {
  it('matches by barcode regardless of name/values', () => {
    expect(
      isAlreadySaved([SAVED], '1234567890123', 'Completely different name', { calories: 1, protein: 1, carbs: 1, fat: 1 })
    ).toBe(true);
  });

  it('matches by name (case/whitespace-insensitive) + exact per-100g values when there is no barcode', () => {
    expect(
      isAlreadySaved([SAVED], null, '  OATMEAL  ', { calories: 380, protein: 13, carbs: 60, fat: 7 })
    ).toBe(true);
  });

  it('does not match when values differ and there is no barcode to fall back on', () => {
    expect(isAlreadySaved([SAVED], null, 'Oatmeal', { calories: 999, protein: 13, carbs: 60, fat: 7 })).toBe(false);
  });

  it('does not match an unrelated barcode against a name-only product', () => {
    expect(isAlreadySaved([SAVED], '0000000000000', 'Oatmeal', { calories: 999, protein: 1, carbs: 1, fat: 1 })).toBe(
      false
    );
  });

  it('returns false for an empty list', () => {
    expect(isAlreadySaved([], '1234567890123', 'Oatmeal', { calories: 380, protein: 13, carbs: 60, fat: 7 })).toBe(
      false
    );
  });
});

describe('findSavedFoodMatch', () => {
  it('returns the matching record by barcode', () => {
    expect(
      findSavedFoodMatch([SAVED], '1234567890123', 'Completely different name', { calories: 1, protein: 1, carbs: 1, fat: 1 })
    ).toEqual(SAVED);
  });

  it('returns the matching record by name + values when there is no barcode', () => {
    expect(findSavedFoodMatch([SAVED], null, 'oatmeal', { calories: 380, protein: 13, carbs: 60, fat: 7 })).toEqual(
      SAVED
    );
  });

  it('returns null when nothing matches', () => {
    expect(findSavedFoodMatch([SAVED], null, 'Oatmeal', { calories: 999, protein: 13, carbs: 60, fat: 7 })).toBeNull();
  });

  it('prefers the barcode match over a coincidental name+values match elsewhere in the list', () => {
    const byBarcode: SavedFood = { ...SAVED, id: 'by-barcode', barcode: '999', name: 'Other' };
    const byNameValues: SavedFood = { ...SAVED, id: 'by-name', barcode: null };
    expect(
      findSavedFoodMatch([byNameValues, byBarcode], '999', 'Oatmeal', { calories: 380, protein: 13, carbs: 60, fat: 7 })
    ).toEqual(byBarcode);
  });

  it('falls back to name+values when the given barcode matches nothing', () => {
    const byNameValues: SavedFood = { ...SAVED, id: 'by-name', barcode: null };
    expect(
      findSavedFoodMatch([byNameValues], '000-unrelated', 'Oatmeal', { calories: 380, protein: 13, carbs: 60, fat: 7 })
    ).toEqual(byNameValues);
  });
});

describe('roundTo1 / isAlreadySaved rounding', () => {
  it('rounds to one decimal', () => {
    expect(roundTo1(52.3333)).toBe(52.3);
    expect(roundTo1(0.05)).toBe(0.1);
  });

  it('matches a barcode-less food whose per-100g values were rounded on save', () => {
    const saved = [
      {
        id: '1', user_id: 'u', name: 'Oats', brand: null, barcode: null,
        calories_per_100g: 52.3, protein_per_100g: 1.2, carbs_per_100g: 10.4, fat_per_100g: 0.5,
        is_custom: false, created_at: '2026-10-15T00:00:00Z',
      },
    ];
    expect(isAlreadySaved(saved, null, ' oats ', { calories: 52.3333, protein: 1.19, carbs: 10.41, fat: 0.52 })).toBe(true);
  });
});

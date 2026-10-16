import { applySavedFoodAdd, applySavedFoodDelete, applySavedFoodUpdate, savedFoodScopeId } from './saved-food-mutations';
import type { SavedFood } from './use-saved-foods';

// saved-food-mutations.ts also imports '@/lib/supabase' for
// registerSavedFoodMutationDefaults's mutationFn (not exercised by these
// pure-function tests) — mocked (and hoisted above these imports by Jest's
// babel transform regardless of this placement) so this test doesn't have
// to load the real module's AsyncStorage/native import.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const SAMPLE: SavedFood = {
  id: 'a',
  user_id: 'u1',
  name: 'Oatmeal',
  brand: null,
  barcode: null,
  calories_per_100g: 380,
  protein_per_100g: 13,
  carbs_per_100g: 60,
  fat_per_100g: 7,
  is_custom: true,
  created_at: '2026-01-01T08:00:00.000Z',
};

describe('savedFoodScopeId', () => {
  it('builds a stable id from userId', () => {
    expect(savedFoodScopeId('u1')).toBe('saved-foods:u1');
  });
});

describe('applySavedFoodAdd', () => {
  it('prepends the new entry to an empty list', () => {
    expect(applySavedFoodAdd([], SAMPLE)).toEqual([SAMPLE]);
  });

  it('prepends so the newest entry is first, matching the server order', () => {
    const other: SavedFood = { ...SAMPLE, id: 'b', name: 'Toast' };
    expect(applySavedFoodAdd([other], SAMPLE)).toEqual([SAMPLE, other]);
  });
});

describe('applySavedFoodUpdate', () => {
  it('merges the patch onto the matching entry, keeping its id/brand/barcode/is_custom', () => {
    const result = applySavedFoodUpdate([SAMPLE], 'a', {
      name: 'Oatmeal (updated)',
      calories_per_100g: 400,
      protein_per_100g: 14,
      carbs_per_100g: 62,
      fat_per_100g: 8,
    });
    expect(result).toEqual([
      { ...SAMPLE, name: 'Oatmeal (updated)', calories_per_100g: 400, protein_per_100g: 14, carbs_per_100g: 62, fat_per_100g: 8 },
    ]);
  });

  it('leaves the list unchanged if no entry matches the id', () => {
    const result = applySavedFoodUpdate([SAMPLE], 'missing', {
      name: 'Nope',
      calories_per_100g: 1,
      protein_per_100g: 1,
      carbs_per_100g: 1,
      fat_per_100g: 1,
    });
    expect(result).toEqual([SAMPLE]);
  });
});

describe('applySavedFoodDelete', () => {
  it('removes the matching entry', () => {
    expect(applySavedFoodDelete([SAMPLE], 'a')).toEqual([]);
  });

  it('leaves the list unchanged if no entry matches the id', () => {
    expect(applySavedFoodDelete([SAMPLE], 'missing')).toEqual([SAMPLE]);
  });
});

import { applyFoodLogAdd, applyFoodLogDelete, applyFoodLogUpdate, foodLogScopeId } from './food-log-mutations';
import type { FoodLog } from './use-today-food-logs';

// food-log-mutations.ts also imports '@/lib/supabase' for registerFoodLogMutationDefaults's
// mutationFn (not exercised by these pure-function tests) — mocked (and hoisted
// above these imports by Jest's babel transform regardless of this placement)
// so this test doesn't have to load the real module's AsyncStorage/native import.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const SAMPLE: FoodLog = {
  id: 'a',
  user_id: 'u1',
  date: '2026-01-01',
  meal_type: 'breakfast',
  name: 'Oatmeal',
  calories: 200,
  protein_g: 10,
  carbs_g: 30,
  fat_g: 5,
  created_at: '2026-01-01T08:00:00.000Z',
};

describe('foodLogScopeId', () => {
  it('builds a stable id from userId and date', () => {
    expect(foodLogScopeId('u1', '2026-01-01')).toBe('food-logs:u1:2026-01-01');
  });
});

describe('applyFoodLogAdd', () => {
  it('appends the new entry to an empty list', () => {
    expect(applyFoodLogAdd([], SAMPLE)).toEqual([SAMPLE]);
  });

  it('appends without disturbing existing entries', () => {
    const other: FoodLog = { ...SAMPLE, id: 'b', name: 'Toast' };
    expect(applyFoodLogAdd([other], SAMPLE)).toEqual([other, SAMPLE]);
  });
});

describe('applyFoodLogUpdate', () => {
  it('merges the patch onto the matching entry, keeping its id/date/created_at', () => {
    const result = applyFoodLogUpdate([SAMPLE], 'a', {
      meal_type: 'lunch',
      name: 'Oatmeal (updated)',
      calories: 250,
      protein_g: 12,
      carbs_g: 35,
      fat_g: 6,
    });
    expect(result).toEqual([
      { ...SAMPLE, meal_type: 'lunch', name: 'Oatmeal (updated)', calories: 250, protein_g: 12, carbs_g: 35, fat_g: 6 },
    ]);
  });

  it('leaves the list unchanged if no entry matches the id', () => {
    const result = applyFoodLogUpdate([SAMPLE], 'missing', {
      meal_type: 'dinner',
      name: 'Nope',
      calories: 999,
      protein_g: 1,
      carbs_g: 1,
      fat_g: 1,
    });
    expect(result).toEqual([SAMPLE]);
  });
});

describe('applyFoodLogDelete', () => {
  it('removes the matching entry', () => {
    expect(applyFoodLogDelete([SAMPLE], 'a')).toEqual([]);
  });

  it('leaves the list unchanged if no entry matches the id', () => {
    expect(applyFoodLogDelete([SAMPLE], 'missing')).toEqual([SAMPLE]);
  });
});

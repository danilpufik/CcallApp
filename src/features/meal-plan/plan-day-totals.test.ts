import { computePlanDayTotals } from './plan-day-totals';
import type { Recipe } from '@/features/recipes/recipe-types';
import type { MealPlanEntry } from './plan-types';

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: 'recipe-1',
    user_id: 'u1',
    name: 'Borscht',
    servings: 2,
    notes: null,
    ingredients: [{ id: 'i1', name: 'Potato', unit: 'g', grams: 200, per100g: { calories: 100, protein: 2, carbs: 20, fat: 0 } }],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<MealPlanEntry> = {}): MealPlanEntry {
  return {
    id: 'entry-1',
    user_id: 'u1',
    recipe_id: 'recipe-1',
    date: '2026-01-05',
    meal_type: 'lunch',
    servings: 1,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('computePlanDayTotals', () => {
  it('returns null calories for a day with no entries', () => {
    const result = computePlanDayTotals(['2026-01-05'], [], []);
    expect(result).toEqual([{ date: '2026-01-05', calories: null }]);
  });

  it('sums per-serving calories across all entries for a day', () => {
    const recipe = makeRecipe(); // 200g potato @ 100kcal/100g = 200 total / 2 servings = 100 kcal/serving
    const entries = [makeEntry({ servings: 1 }), makeEntry({ id: 'entry-2', servings: 2 })];
    const result = computePlanDayTotals(['2026-01-05'], entries, [recipe]);
    // 100 * 1 + 100 * 2 = 300
    expect(result).toEqual([{ date: '2026-01-05', calories: 300 }]);
  });

  it('skips an entry whose recipe no longer exists', () => {
    const entries = [makeEntry({ recipe_id: 'missing-recipe' })];
    const result = computePlanDayTotals(['2026-01-05'], entries, []);
    expect(result).toEqual([{ date: '2026-01-05', calories: 0 }]);
  });

  it('keeps each date independent and in the given order', () => {
    const recipe = makeRecipe();
    const entries = [makeEntry({ date: '2026-01-06' })];
    const result = computePlanDayTotals(['2026-01-05', '2026-01-06', '2026-01-07'], entries, [recipe]);
    expect(result).toEqual([
      { date: '2026-01-05', calories: null },
      { date: '2026-01-06', calories: 100 },
      { date: '2026-01-07', calories: null },
    ]);
  });

  it('does not mutate its inputs', () => {
    const recipe = makeRecipe();
    const entries = [makeEntry()];
    const datesCopy = ['2026-01-05'];
    const entriesCopy = [...entries];
    const recipesCopy = [recipe];
    computePlanDayTotals(datesCopy, entriesCopy, recipesCopy);
    expect(datesCopy).toEqual(['2026-01-05']);
    expect(entriesCopy).toEqual(entries);
    expect(recipesCopy).toEqual([recipe]);
  });
});

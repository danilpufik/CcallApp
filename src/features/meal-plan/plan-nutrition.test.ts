import type { Recipe, RecipeIngredient } from '@/features/recipes/recipe-types';

import { dayTotals, entryNutrition, mealTotals } from './plan-nutrition';
import type { MealPlanEntry } from './plan-types';

const RICE: RecipeIngredient = { id: 'rice', name: 'Rice', unit: 'g', grams: 150, per100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 } };
const EGGS: RecipeIngredient = {
  id: 'eggs',
  name: 'Eggs',
  unit: 'piece',
  pieces: 2,
  pieceWeightG: 55,
  perPiece: { calories: 78, protein: 6.3, carbs: 0.4, fat: 5.3 },
};

const RECIPE: Recipe = {
  id: 'recipe-1',
  user_id: 'u1',
  name: 'Omelette rice bowl',
  servings: 2,
  notes: null,
  ingredients: [RICE, EGGS],
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
};

function makeEntry(overrides: Partial<MealPlanEntry>): MealPlanEntry {
  return {
    id: 'entry-1',
    user_id: 'u1',
    recipe_id: 'recipe-1',
    date: '2026-10-19',
    meal_type: 'lunch',
    servings: 1,
    created_at: '2026-10-18T00:00:00.000Z',
    ...overrides,
  };
}

function expectCloseTo(actual: { calories: number; protein: number; carbs: number; fat: number }, expected: typeof actual): void {
  expect(actual.calories).toBeCloseTo(expected.calories, 9);
  expect(actual.protein).toBeCloseTo(expected.protein, 9);
  expect(actual.carbs).toBeCloseTo(expected.carbs, 9);
  expect(actual.fat).toBeCloseTo(expected.fat, 9);
}

describe('entryNutrition', () => {
  it('scales the recipe perServing by entry.servings (hand-computed)', () => {
    // recipe totals: calories 351, protein 16.65, carbs 42.8, fat 11.05
    // perServing (servings=2): calories 175.5, protein 8.325, carbs 21.4, fat 5.525
    // entry.servings=1.5: calories 263.25, protein 12.4875, carbs 32.1, fat 8.2875
    const entry = makeEntry({ servings: 1.5 });
    expectCloseTo(entryNutrition(entry, RECIPE), { calories: 263.25, protein: 12.4875, carbs: 32.1, fat: 8.2875 });
  });

  it('entry.servings=1 returns exactly the recipe perServing (hand-computed)', () => {
    const entry = makeEntry({ servings: 1 });
    expectCloseTo(entryNutrition(entry, RECIPE), { calories: 175.5, protein: 8.325, carbs: 21.4, fat: 5.525 });
  });
});

describe('dayTotals', () => {
  it('sums across entries using the matching recipe from recipesById (hand-computed)', () => {
    const recipesById = new Map([['recipe-1', RECIPE]]);
    const entries = [makeEntry({ id: 'e1', servings: 1 }), makeEntry({ id: 'e2', servings: 0.5 })];
    // e1 (servings=1): calories 175.5; e2 (servings=0.5): calories 87.75
    // total calories: 263.25
    expectCloseTo(dayTotals(entries, recipesById), { calories: 263.25, protein: 12.4875, carbs: 32.1, fat: 8.2875 });
  });

  it('skips an entry whose recipe is missing from recipesById, rather than throwing', () => {
    const recipesById = new Map<string, Recipe>(); // empty — recipe not loaded/deleted
    const entries = [makeEntry({ id: 'e1' })];
    expect(dayTotals(entries, recipesById)).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  });

  it('returns all-zero totals for an empty entry list', () => {
    expect(dayTotals([], new Map())).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe('mealTotals', () => {
  it('filters entries to the given meal_type before summing', () => {
    const recipesById = new Map([['recipe-1', RECIPE]]);
    const entries = [
      makeEntry({ id: 'e1', meal_type: 'breakfast', servings: 1 }),
      makeEntry({ id: 'e2', meal_type: 'lunch', servings: 1 }),
    ];
    // Only e2 (lunch) counted: calories 175.5
    expectCloseTo(mealTotals(entries, 'lunch', recipesById), { calories: 175.5, protein: 8.325, carbs: 21.4, fat: 5.525 });
    expect(mealTotals(entries, 'dinner', recipesById)).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

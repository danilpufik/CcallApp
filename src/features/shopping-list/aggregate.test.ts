import type { MealPlanEntry } from '@/features/meal-plan/plan-types';
import type { Recipe, RecipeIngredient } from '@/features/recipes/recipe-types';

import { buildShoppingList, itemKey, normalizeItemName } from './aggregate';

const DUMMY_PER100G = { calories: 100, protein: 1, carbs: 1, fat: 1 };

function gIngredient(name: string, grams: number): RecipeIngredient {
  return { id: `${name}-${grams}`, name, unit: 'g', grams, per100g: DUMMY_PER100G };
}

function pieceIngredient(name: string, pieces: number): RecipeIngredient {
  return { id: `${name}-${pieces}-piece`, name, unit: 'piece', pieces, pieceWeightG: 50, perPiece: DUMMY_PER100G };
}

function makeRecipe(id: string, servings: number, ingredients: RecipeIngredient[]): Recipe {
  return { id, user_id: 'u1', name: `Recipe ${id}`, servings, notes: null, ingredients, created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z' };
}

function makeEntry(overrides: Partial<MealPlanEntry>): MealPlanEntry {
  return {
    id: `entry-${Math.random()}`,
    user_id: 'u1',
    recipe_id: 'recipe-a',
    date: '2026-10-19',
    meal_type: 'lunch',
    servings: 1,
    created_at: '2026-10-18T00:00:00.000Z',
    ...overrides,
  };
}

describe('normalizeItemName / itemKey', () => {
  it('trims, collapses internal whitespace, and lowercases', () => {
    expect(normalizeItemName('  Борошно   пшеничне  ')).toBe('борошно пшеничне');
  });

  it('keeps g and piece keys distinct for the same name', () => {
    expect(itemKey('Flour', 'g')).not.toBe(itemKey('Flour', 'piece'));
  });
});

describe('buildShoppingList', () => {
  it('scales ingredient quantities by entry.servings / recipe.servings (4-serving recipe, 2-serving entry = half)', () => {
    const recipe = makeRecipe('recipe-a', 4, [gIngredient('Rice', 200)]);
    const entry = makeEntry({ recipe_id: 'recipe-a', servings: 2 });
    const recipesById = new Map([['recipe-a', recipe]]);
    const result = buildShoppingList([entry], recipesById, new Set(['2026-10-19']));
    expect(result.items).toEqual([{ key: itemKey('Rice', 'g'), name: 'Rice', unit: 'g', amount: 100 }]);
  });

  it('scales up when entry.servings exceeds recipe.servings (2-serving recipe, 3-serving entry = x1.5)', () => {
    const recipe = makeRecipe('recipe-a', 2, [gIngredient('Rice', 100)]);
    const entry = makeEntry({ recipe_id: 'recipe-a', servings: 3 });
    const recipesById = new Map([['recipe-a', recipe]]);
    const result = buildShoppingList([entry], recipesById, new Set(['2026-10-19']));
    expect(result.items).toEqual([{ key: itemKey('Rice', 'g'), name: 'Rice', unit: 'g', amount: 150 }]);
  });

  it('merges the same ingredient name across recipes regardless of case/whitespace, but keeps g and piece separate', () => {
    const recipeA = makeRecipe('recipe-a', 1, [gIngredient('Борошно', 100)]);
    const recipeB = makeRecipe('recipe-b', 1, [gIngredient('  борошно  ', 50)]);
    const recipeC = makeRecipe('recipe-c', 1, [pieceIngredient('Борошно', 2)]);
    const recipesById = new Map([
      ['recipe-a', recipeA],
      ['recipe-b', recipeB],
      ['recipe-c', recipeC],
    ]);
    const entries = [
      makeEntry({ recipe_id: 'recipe-a', servings: 1 }),
      makeEntry({ recipe_id: 'recipe-b', servings: 1 }),
      makeEntry({ recipe_id: 'recipe-c', servings: 1 }),
    ];
    const result = buildShoppingList(entries, recipesById, new Set(['2026-10-19']));
    // Exactly 2 rows: merged g-borошно (100+50=150) and the separate piece row (2).
    expect(result.items).toEqual([
      { key: itemKey('Борошно', 'g'), name: 'Борошно', unit: 'g', amount: 150 },
      { key: itemKey('Борошно', 'piece'), name: 'Борошно', unit: 'piece', amount: 2 },
    ]);
  });

  it('rounds the SUM once at the end, not each contribution — three 0.4g contributions must total 1g, not vanish to 0', () => {
    // grams=1 (the minimum valid value) scaled by factor 2/5=0.4 => 0.4g each.
    const recipe1 = makeRecipe('r1', 5, [gIngredient('Salt', 1)]);
    const recipe2 = makeRecipe('r2', 5, [gIngredient('Salt', 1)]);
    const recipe3 = makeRecipe('r3', 5, [gIngredient('Salt', 1)]);
    const recipesById = new Map([
      ['r1', recipe1],
      ['r2', recipe2],
      ['r3', recipe3],
    ]);
    const entries = [
      makeEntry({ recipe_id: 'r1', servings: 2 }),
      makeEntry({ recipe_id: 'r2', servings: 2 }),
      makeEntry({ recipe_id: 'r3', servings: 2 }),
    ];
    const result = buildShoppingList(entries, recipesById, new Set(['2026-10-19']));
    // Naive per-contribution rounding would give 3 x round(0.4) = 3 x 0 = 0.
    // Summing first (0.4+0.4+0.4=1.2) then rounding once gives 1.
    expect(result.items).toEqual([{ key: itemKey('Salt', 'g'), name: 'Salt', unit: 'g', amount: 1 }]);
  });

  it('clamps a non-zero gram total that would round down to 0 up to a minimum of 1g', () => {
    const recipe = makeRecipe('r1', 10, [gIngredient('Pepper', 1)]);
    const entry = makeEntry({ recipe_id: 'r1', servings: 1 }); // factor 0.1 -> 0.1g, rounds to 0 without the floor
    const recipesById = new Map([['r1', recipe]]);
    const result = buildShoppingList([entry], recipesById, new Set(['2026-10-19']));
    expect(result.items).toEqual([{ key: itemKey('Pepper', 'g'), name: 'Pepper', unit: 'g', amount: 1 }]);
  });

  it('rounds a piece amount to 2 decimal places (hand-computed: 1 piece / 3 servings = 0.333... -> 0.33)', () => {
    const recipe = makeRecipe('r1', 3, [pieceIngredient('Egg', 1)]);
    const entry = makeEntry({ recipe_id: 'r1', servings: 1 }); // factor 1/3
    const recipesById = new Map([['r1', recipe]]);
    const result = buildShoppingList([entry], recipesById, new Set(['2026-10-19']));
    expect(result.items).toEqual([{ key: itemKey('Egg', 'piece'), name: 'Egg', unit: 'piece', amount: 0.33 }]);
  });

  it('filters out entries whose date is not in selectedDates', () => {
    const recipe = makeRecipe('r1', 1, [gIngredient('Rice', 100)]);
    const included = makeEntry({ recipe_id: 'r1', date: '2026-10-19' });
    const excluded = makeEntry({ recipe_id: 'r1', date: '2026-10-20' });
    const recipesById = new Map([['r1', recipe]]);
    const result = buildShoppingList([included, excluded], recipesById, new Set(['2026-10-19']));
    expect(result.items).toEqual([{ key: itemKey('Rice', 'g'), name: 'Rice', unit: 'g', amount: 100 }]);
  });

  it('skips an entry whose recipe is missing from recipesById and reports skippedEntries', () => {
    const entry = makeEntry({ recipe_id: 'missing-recipe' });
    const result = buildShoppingList([entry], new Map(), new Set(['2026-10-19']));
    expect(result).toEqual({ items: [], skippedEntries: true });
  });

  it('does not set skippedEntries when every entry resolves', () => {
    const recipe = makeRecipe('r1', 1, [gIngredient('Rice', 100)]);
    const entry = makeEntry({ recipe_id: 'r1' });
    const result = buildShoppingList([entry], new Map([['r1', recipe]]), new Set(['2026-10-19']));
    expect(result.skippedEntries).toBe(false);
  });

  it('orders items deterministically by normalized name then unit', () => {
    const recipe = makeRecipe('r1', 1, [pieceIngredient('Zucchini', 1), gIngredient('apple', 100), gIngredient('Banana', 100)]);
    const entry = makeEntry({ recipe_id: 'r1' });
    const result = buildShoppingList([entry], new Map([['r1', recipe]]), new Set(['2026-10-19']));
    expect(result.items.map((item) => item.name)).toEqual(['apple', 'Banana', 'Zucchini']);
  });

  it('returns an empty result for empty input', () => {
    expect(buildShoppingList([], new Map(), new Set())).toEqual({ items: [], skippedEntries: false });
  });
});

import { parseRecipeIngredients, parseRecipeRow, type RecipeIngredient } from './recipe-types';

const VALID_G_INGREDIENT: RecipeIngredient = {
  id: 'a',
  name: 'Rice',
  unit: 'g',
  grams: 150,
  per100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 },
};
const VALID_PIECE_INGREDIENT: RecipeIngredient = {
  id: 'b',
  name: 'Egg',
  unit: 'piece',
  pieces: 2,
  pieceWeightG: 55,
  perPiece: { calories: 78, protein: 6.3, carbs: 0.4, fat: 5.3 },
};
const VALID_RECENT_INGREDIENT: RecipeIngredient = {
  id: 'c',
  name: 'Leftover soup',
  unit: 'piece',
  pieces: 1,
  pieceWeightG: null,
  perPiece: { calories: 220, protein: 8, carbs: 20, fat: 10 },
};

describe('parseRecipeIngredients', () => {
  it('returns an empty array for non-array input', () => {
    expect(parseRecipeIngredients(null)).toEqual([]);
    expect(parseRecipeIngredients('not an array')).toEqual([]);
    expect(parseRecipeIngredients({})).toEqual([]);
  });

  it('keeps a valid g-unit ingredient as-is', () => {
    expect(parseRecipeIngredients([VALID_G_INGREDIENT])).toEqual([VALID_G_INGREDIENT]);
  });

  it('keeps a valid piece-unit ingredient (with a known pieceWeightG)', () => {
    expect(parseRecipeIngredients([VALID_PIECE_INGREDIENT])).toEqual([VALID_PIECE_INGREDIENT]);
  });

  it('keeps a valid piece-unit ingredient with pieceWeightG: null (the "recent" snapshot shape)', () => {
    expect(parseRecipeIngredients([VALID_RECENT_INGREDIENT])).toEqual([VALID_RECENT_INGREDIENT]);
  });

  it('drops an element with an out-of-range grams value, keeping the rest of the array', () => {
    const tooHeavy = { ...VALID_G_INGREDIENT, id: 'd', grams: 6000 };
    expect(parseRecipeIngredients([VALID_G_INGREDIENT, tooHeavy])).toEqual([VALID_G_INGREDIENT]);
  });

  it('drops an element with pieces not on the 0.25 step', () => {
    const badStep = { ...VALID_PIECE_INGREDIENT, id: 'e', pieces: 1.3 };
    expect(parseRecipeIngredients([badStep])).toEqual([]);
  });

  it('drops an element whose per100g calories exceed the 900 kcal/100g bound', () => {
    const tooCaloric = { ...VALID_G_INGREDIENT, id: 'f', per100g: { ...VALID_G_INGREDIENT.per100g, calories: 950 } };
    expect(parseRecipeIngredients([tooCaloric])).toEqual([]);
  });

  it('does NOT clamp perPiece nutrition to the per100g bounds (a whole dish can exceed 900 kcal)', () => {
    const bigPortion = { ...VALID_PIECE_INGREDIENT, id: 'g', perPiece: { calories: 1800, protein: 40, carbs: 150, fat: 60 } };
    expect(parseRecipeIngredients([bigPortion])).toEqual([bigPortion]);
  });

  it('drops a malformed element (missing name) without discarding valid siblings', () => {
    const malformed = { id: 'h', unit: 'g', grams: 100, per100g: VALID_G_INGREDIENT.per100g };
    expect(parseRecipeIngredients([VALID_G_INGREDIENT, malformed, VALID_PIECE_INGREDIENT])).toEqual([
      VALID_G_INGREDIENT,
      VALID_PIECE_INGREDIENT,
    ]);
  });

  it('caps at 50 ingredients even if the stored array is longer', () => {
    const many: unknown[] = Array.from({ length: 60 }, (_, i) => ({ ...VALID_G_INGREDIENT, id: `g-${i}` }));
    const parsed = parseRecipeIngredients(many);
    expect(parsed).toHaveLength(50);
  });

  it('rejects an unknown unit value', () => {
    expect(parseRecipeIngredients([{ ...VALID_G_INGREDIENT, unit: 'ml' }])).toEqual([]);
  });
});

describe('parseRecipeRow', () => {
  const baseRow = {
    id: 'r1',
    user_id: 'u1',
    name: 'Omelette',
    servings: 2,
    notes: 'Serve hot',
    ingredients: [VALID_G_INGREDIENT],
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-02T00:00:00.000Z',
  };

  it('parses a well-formed row', () => {
    expect(parseRecipeRow(baseRow)).toEqual({
      id: 'r1',
      user_id: 'u1',
      name: 'Omelette',
      servings: 2,
      notes: 'Serve hot',
      ingredients: [VALID_G_INGREDIENT],
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-02T00:00:00.000Z',
    });
  });

  it('returns null when a required field is missing/wrong type (id)', () => {
    expect(parseRecipeRow({ ...baseRow, id: 42 })).toBeNull();
  });

  it('defaults servings to 1 when the stored value is not a finite number', () => {
    const row = parseRecipeRow({ ...baseRow, servings: 'two' });
    expect(row?.servings).toBe(1);
  });

  it('defaults servings to 1 when the stored value is out of the 1-50 range (e.g. 0 — would divide by zero downstream)', () => {
    expect(parseRecipeRow({ ...baseRow, servings: 0 })?.servings).toBe(1);
    expect(parseRecipeRow({ ...baseRow, servings: 51 })?.servings).toBe(1);
    expect(parseRecipeRow({ ...baseRow, servings: 2.5 })?.servings).toBe(1);
  });

  it('defaults notes to null when the stored value is not a string', () => {
    const row = parseRecipeRow({ ...baseRow, notes: 42 });
    expect(row?.notes).toBeNull();
  });

  it('drops invalid ingredient elements rather than returning null for the whole row', () => {
    const row = parseRecipeRow({ ...baseRow, ingredients: [VALID_G_INGREDIENT, { bad: true }] });
    expect(row?.ingredients).toEqual([VALID_G_INGREDIENT]);
  });

  it('returns null for a non-object input', () => {
    expect(parseRecipeRow(null)).toBeNull();
    expect(parseRecipeRow('row')).toBeNull();
  });
});

// Type-level sanity check: the discriminated union forces exactly one shape
// per unit — if this file still compiles, the union is doing its job.
const _typeCheck: RecipeIngredient[] = [VALID_G_INGREDIENT, VALID_PIECE_INGREDIENT];
void _typeCheck;

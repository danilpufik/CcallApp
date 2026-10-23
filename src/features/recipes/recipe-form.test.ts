import { buildRecipePayload, isValidNotes, isValidRecipeForm, isValidRecipeName, isValidServings } from './recipe-form';
import type { RecipeIngredient } from './recipe-types';

const ONE_INGREDIENT: RecipeIngredient[] = [
  { id: 'a', name: 'Rice', unit: 'g', grams: 100, per100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 } },
];

describe('isValidRecipeName', () => {
  it('accepts a 1-character name', () => expect(isValidRecipeName('A')).toBe(true));
  it('accepts an 80-character name', () => expect(isValidRecipeName('a'.repeat(80))).toBe(true));
  it('rejects an 81-character name', () => expect(isValidRecipeName('a'.repeat(81))).toBe(false));
  it('rejects whitespace-only', () => expect(isValidRecipeName('   ')).toBe(false));
});

describe('isValidServings', () => {
  it('accepts the lower bound (1)', () => expect(isValidServings(1)).toBe(true));
  it('accepts the upper bound (50)', () => expect(isValidServings(50)).toBe(true));
  it('rejects 0', () => expect(isValidServings(0)).toBe(false));
  it('rejects 51', () => expect(isValidServings(51)).toBe(false));
  it('rejects a non-integer (2.5)', () => expect(isValidServings(2.5)).toBe(false));
});

describe('isValidNotes', () => {
  it('accepts an empty string', () => expect(isValidNotes('')).toBe(true));
  it('accepts exactly 2000 characters', () => expect(isValidNotes('a'.repeat(2000))).toBe(true));
  it('rejects 2001 characters', () => expect(isValidNotes('a'.repeat(2001))).toBe(false));
});

describe('isValidRecipeForm', () => {
  const validForm = { name: 'Omelette', servings: 2, notes: '', ingredients: ONE_INGREDIENT };

  it('accepts a minimal valid form', () => expect(isValidRecipeForm(validForm)).toBe(true));
  it('rejects a form with zero ingredients', () => expect(isValidRecipeForm({ ...validForm, ingredients: [] })).toBe(false));
  it('rejects a form with more than 50 ingredients', () => {
    const tooMany = Array.from({ length: 51 }, (_, i) => ({ ...ONE_INGREDIENT[0]!, id: `i-${i}` }));
    expect(isValidRecipeForm({ ...validForm, ingredients: tooMany })).toBe(false);
  });
  it('rejects an invalid name', () => expect(isValidRecipeForm({ ...validForm, name: '' })).toBe(false));
  it('rejects invalid servings', () => expect(isValidRecipeForm({ ...validForm, servings: 0 })).toBe(false));
  it('rejects notes over the limit', () => expect(isValidRecipeForm({ ...validForm, notes: 'a'.repeat(2001) })).toBe(false));
});

describe('buildRecipePayload', () => {
  it('trims the name and turns empty/whitespace notes into null', () => {
    const payload = buildRecipePayload({ name: '  Omelette  ', servings: 2, notes: '   ', ingredients: ONE_INGREDIENT });
    expect(payload).toEqual({ name: 'Omelette', servings: 2, notes: null, ingredients: ONE_INGREDIENT });
  });

  it('trims non-empty notes rather than nulling them', () => {
    const payload = buildRecipePayload({ name: 'Omelette', servings: 2, notes: '  Serve hot  ', ingredients: ONE_INGREDIENT });
    expect(payload.notes).toBe('Serve hot');
  });
});

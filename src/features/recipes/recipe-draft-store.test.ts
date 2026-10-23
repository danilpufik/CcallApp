import { addIngredient, clearDraft, getDraft, removeIngredient, startDraft, updateDraft, updateIngredient } from './recipe-draft-store';
import type { RecipeIngredient } from './recipe-types';

const INGREDIENT: RecipeIngredient = { id: 'i1', name: 'Rice', unit: 'g', grams: 100, per100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3 } };
const INGREDIENT_2: RecipeIngredient = { id: 'i2', name: 'Egg', unit: 'piece', pieces: 2, pieceWeightG: 55, perPiece: { calories: 78, protein: 6.3, carbs: 0.4, fat: 5.3 } };

afterEach(() => {
  clearDraft();
});

describe('startDraft', () => {
  it('starts an empty draft when given null', () => {
    startDraft(null);
    expect(getDraft()).toEqual({ editingId: null, name: '', servings: 1, notes: '', ingredients: [] });
  });

  it('seeds the draft from an existing recipe, defaulting null notes to an empty string', () => {
    startDraft({ id: 'r1', name: 'Omelette', servings: 2, notes: null, ingredients: [INGREDIENT] });
    expect(getDraft()).toEqual({ editingId: 'r1', name: 'Omelette', servings: 2, notes: '', ingredients: [INGREDIENT] });
  });
});

describe('updateDraft', () => {
  it('merges name/servings/notes into the active draft', () => {
    startDraft(null);
    updateDraft({ name: 'New name', servings: 4 });
    expect(getDraft()).toMatchObject({ name: 'New name', servings: 4, notes: '' });
  });

  it('is a no-op with no active draft', () => {
    clearDraft();
    updateDraft({ name: 'x' });
    expect(getDraft()).toBeNull();
  });
});

describe('addIngredient / updateIngredient / removeIngredient', () => {
  it('appends ingredients in order', () => {
    startDraft(null);
    addIngredient(INGREDIENT);
    addIngredient(INGREDIENT_2);
    expect(getDraft()?.ingredients).toEqual([INGREDIENT, INGREDIENT_2]);
  });

  it('patches only the matching ingredient by id', () => {
    startDraft(null);
    addIngredient(INGREDIENT);
    addIngredient(INGREDIENT_2);
    updateIngredient('i1', { grams: 200 });
    expect(getDraft()?.ingredients).toEqual([{ ...INGREDIENT, grams: 200 }, INGREDIENT_2]);
  });

  it('removes only the matching ingredient by id', () => {
    startDraft(null);
    addIngredient(INGREDIENT);
    addIngredient(INGREDIENT_2);
    removeIngredient('i1');
    expect(getDraft()?.ingredients).toEqual([INGREDIENT_2]);
  });

  it('are no-ops with no active draft', () => {
    clearDraft();
    addIngredient(INGREDIENT);
    updateIngredient('i1', { grams: 1 });
    removeIngredient('i1');
    expect(getDraft()).toBeNull();
  });
});

describe('clearDraft', () => {
  it('resets the draft to null', () => {
    startDraft({ id: 'r1', name: 'Omelette', servings: 2, notes: 'hi', ingredients: [INGREDIENT] });
    clearDraft();
    expect(getDraft()).toBeNull();
  });
});

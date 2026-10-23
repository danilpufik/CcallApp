import { RECIPE_LIMITS, type RecipeIngredient } from './recipe-types';

const NOTES_MAX_LENGTH = 2000;
const MIN_SERVINGS = 1;
const MAX_SERVINGS = 50;

export interface RecipeFormState {
  name: string;
  servings: number;
  notes: string;
  ingredients: RecipeIngredient[];
}

export interface RecipePayload {
  name: string;
  servings: number;
  notes: string | null;
  ingredients: RecipeIngredient[];
}

export function isValidRecipeName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= RECIPE_LIMITS.NAME_MAX_LENGTH;
}

export function isValidServings(servings: number): boolean {
  return Number.isInteger(servings) && servings >= MIN_SERVINGS && servings <= MAX_SERVINGS;
}

export function isValidNotes(notes: string): boolean {
  return notes.trim().length <= NOTES_MAX_LENGTH;
}

export function isValidIngredientCount(ingredients: RecipeIngredient[]): boolean {
  return ingredients.length >= 1 && ingredients.length <= RECIPE_LIMITS.MAX_INGREDIENTS;
}

export function isValidRecipeForm(form: RecipeFormState): boolean {
  return (
    isValidRecipeName(form.name) &&
    isValidServings(form.servings) &&
    isValidNotes(form.notes) &&
    isValidIngredientCount(form.ingredients)
  );
}

/** Trims name/notes and turns an empty notes string into null — call only
 * after isValidRecipeForm has confirmed the form is valid. */
export function buildRecipePayload(form: RecipeFormState): RecipePayload {
  const trimmedNotes = form.notes.trim();
  return {
    name: form.name.trim(),
    servings: form.servings,
    notes: trimmedNotes.length > 0 ? trimmedNotes : null,
    ingredients: form.ingredients,
  };
}

export const SERVINGS_LIMITS = { MIN_SERVINGS, MAX_SERVINGS } as const;
export const NOTES_LIMITS = { NOTES_MAX_LENGTH } as const;

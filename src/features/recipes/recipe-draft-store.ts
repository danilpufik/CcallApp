import { useSyncExternalStore } from 'react';

import type { RecipeIngredient } from './recipe-types';

// In-memory only (no AsyncStorage) — a recipe draft only needs to survive a
// trip through other screens within the same app session (ingredient
// picking opens food-search/recipe-ingredient, which can't return a value
// directly through Expo Router), not an app restart. Mirrors reminder-store.ts's
// useSyncExternalStore module-store shape otherwise.

export interface RecipeDraft {
  editingId: string | null;
  name: string;
  servings: number;
  notes: string;
  ingredients: RecipeIngredient[];
}

function emptyDraft(): RecipeDraft {
  return { editingId: null, name: '', servings: 1, notes: '', ingredients: [] };
}

let draft: RecipeDraft | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

/** Starts editing: pass an existing recipe's current fields to edit it, or
 * null to start a brand-new recipe. Always replaces any prior draft. */
export function startDraft(initial: { id: string; name: string; servings: number; notes: string | null; ingredients: RecipeIngredient[] } | null): void {
  draft = initial
    ? { editingId: initial.id, name: initial.name, servings: initial.servings, notes: initial.notes ?? '', ingredients: initial.ingredients }
    : emptyDraft();
  notify();
}

export function updateDraft(patch: Partial<Pick<RecipeDraft, 'name' | 'servings' | 'notes'>>): void {
  if (!draft) {
    return;
  }
  draft = { ...draft, ...patch };
  notify();
}

export function addIngredient(ingredient: RecipeIngredient): void {
  if (!draft) {
    return;
  }
  draft = { ...draft, ingredients: [...draft.ingredients, ingredient] };
  notify();
}

export function updateIngredient(id: string, patch: Partial<RecipeIngredient>): void {
  if (!draft) {
    return;
  }
  draft = {
    ...draft,
    ingredients: draft.ingredients.map((ingredient) => (ingredient.id === id ? ({ ...ingredient, ...patch } as RecipeIngredient) : ingredient)),
  };
  notify();
}

export function removeIngredient(id: string): void {
  if (!draft) {
    return;
  }
  draft = { ...draft, ingredients: draft.ingredients.filter((ingredient) => ingredient.id !== id) };
  notify();
}

/** Called when the recipe-edit screen unmounts without saving (or after a
 * successful save) — see recipe-edit.tsx's cleanup effect. */
export function clearDraft(): void {
  draft = null;
  notify();
}

/** Plain getter (no React) — used by screens doing one-off reads/validation
 * outside render, and by recipe-draft-store.test.ts. */
export function getDraft(): RecipeDraft | null {
  return draft;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): RecipeDraft | null {
  return draft;
}

export function useRecipeDraft(): RecipeDraft | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

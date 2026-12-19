// Pure types + logic only — no React/Supabase import, mirrors
// recipe-types.ts/recipe-nutrition.ts's split for the recipes feature.
// `MealType`/`NewFoodLog` are TYPE-only imports (erased at compile time),
// so this stays a leaf module with zero runtime dependency on Supabase.
import type { MealType, NewFoodLog } from '@/features/food-log/use-today-food-logs';

/** Exactly the fields `add-food-log.tsx` actually writes to `food_logs`
 * (see `NewFoodLog`) minus `meal_type` — a template is meal-agnostic, it
 * gets re-targeted at whichever meal/day it's added to. There is no
 * separate quantity/unit field: `food_logs` has none either, the amount
 * is already baked into these macro values. */
export interface MealTemplateItem {
  name: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface MealTemplate {
  id: string;
  name: string;
  items: MealTemplateItem[];
  createdAt: string;
}

/** What `useCreateMealTemplate` needs — no `id`/`createdAt` yet (assigned
 * on insert, see meal-template-mutations.ts). */
export interface MealTemplateDraft {
  name: string;
  items: MealTemplateItem[];
}

const NAME_MIN_LENGTH = 1;
const NAME_MAX_LENGTH = 60;
const MAX_ITEMS = 40;
const MAX_ITEM_CALORIES = 5000;
const MAX_ITEM_MACRO_G = 1000;

export type TemplateNameValidation = { ok: true; value: string } | { ok: false };

/** Trims and bounds-checks a template name (1-60 chars after trim) — same
 * `{ok,value}`/`{ok:false}` shape as `parseMacroTarget` in
 * macro-targets.ts, so callers can branch the same way. */
export function validateTemplateName(name: string): TemplateNameValidation {
  const trimmed = name.trim();
  if (trimmed.length < NAME_MIN_LENGTH || trimmed.length > NAME_MAX_LENGTH) {
    return { ok: false };
  }
  return { ok: true, value: trimmed };
}

function roundTo1(value: number): number {
  return Math.round(value * 10) / 10;
}

interface LogEntryLike {
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

function isValidLogEntry(entry: LogEntryLike): boolean {
  return (
    entry.name.trim().length > 0 &&
    [entry.calories, entry.protein_g, entry.carbs_g, entry.fat_g].every((value) => Number.isFinite(value) && value >= 0)
  );
}

/**
 * Builds a save-ready draft from a day's `food_logs` entries for one meal.
 * Drops each entry's own `id`/`date`/`meal_type` (a template doesn't carry
 * any of those — see `MealTemplateItem`), trims the given template name,
 * and skips any entry with an empty name or a non-finite/negative macro
 * rather than silently coercing it to zero. Never mutates `entries`.
 */
export function templateFromLogEntries(entries: readonly LogEntryLike[], name: string): MealTemplateDraft {
  const items = entries.filter(isValidLogEntry).map(
    (entry): MealTemplateItem => ({
      name: entry.name.trim(),
      calories: Math.round(entry.calories),
      proteinG: roundTo1(entry.protein_g),
      carbsG: roundTo1(entry.carbs_g),
      fatG: roundTo1(entry.fat_g),
    })
  );
  return { name: name.trim(), items };
}

export interface MealTemplateTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Sums every item's macros — adds first, rounds once at the very end
 * (same rule `recipe-nutrition.ts`'s `portionForLog` follows, for the same
 * reason: repeated rounding drifts the total). */
export function templateTotals(items: readonly MealTemplateItem[]): MealTemplateTotals {
  const sum = items.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      proteinG: acc.proteinG + item.proteinG,
      carbsG: acc.carbsG + item.carbsG,
      fatG: acc.fatG + item.fatG,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );
  return {
    calories: Math.round(sum.calories),
    proteinG: roundTo1(sum.proteinG),
    carbsG: roundTo1(sum.carbsG),
    fatG: roundTo1(sum.fatG),
  };
}

/**
 * Maps a template's items into inputs for the EXISTING food-log add
 * mutation (`useFoodLogs(date).addFoodLog` — see use-meal-templates.ts),
 * so adding a template never duplicates that insert logic. `date` isn't a
 * parameter here: `food_logs` has no per-row date field to fill in (the
 * date only selects WHICH day's `useFoodLogs(date)` mutation to call),
 * it's the hook's job, not this pure mapping's.
 */
export function itemsToLogInputs(items: readonly MealTemplateItem[], mealType: MealType): NewFoodLog[] {
  return items.map((item) => ({
    meal_type: mealType,
    name: item.name,
    calories: item.calories,
    protein_g: item.proteinG,
    carbs_g: item.carbsG,
    fat_g: item.fatG,
  }));
}

// --- DB row parsing (jsonb `items` column) --------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isInRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

function parseItem(raw: unknown): MealTemplateItem | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { name, calories, proteinG, carbsG, fatG } = raw;
  if (typeof name !== 'string' || name.trim().length === 0) {
    return null;
  }
  if (
    isFiniteNumber(calories) &&
    isInRange(calories, 0, MAX_ITEM_CALORIES) &&
    isFiniteNumber(proteinG) &&
    isInRange(proteinG, 0, MAX_ITEM_MACRO_G) &&
    isFiniteNumber(carbsG) &&
    isInRange(carbsG, 0, MAX_ITEM_MACRO_G) &&
    isFiniteNumber(fatG) &&
    isInRange(fatG, 0, MAX_ITEM_MACRO_G)
  ) {
    return { name, calories, proteinG, carbsG, fatG };
  }
  return null;
}

/** Strict parser for the jsonb `items` column — a corrupt/invalid element
 * is DROPPED, not allowed to crash the whole template list (mirrors
 * recipe-types.ts's `parseRecipeIngredients`). Caps at `MAX_ITEMS` even if
 * the stored array somehow exceeds it. */
export function parseMealTemplateItems(raw: unknown): MealTemplateItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const parsed: MealTemplateItem[] = [];
  for (const item of raw) {
    const parsedItem = parseItem(item);
    if (parsedItem) {
      parsed.push(parsedItem);
    }
    if (parsed.length >= MAX_ITEMS) {
      break;
    }
  }
  return parsed;
}

/** Parses one row read back from `meal_templates`. Returns null for a row
 * too malformed to show at all (missing id/name/created_at) — the list
 * screen filters those out instead of crashing, same as
 * recipe-types.ts's `parseRecipeRow`. */
export function parseMealTemplateRow(raw: unknown): MealTemplate | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { id, name, created_at, items } = raw;
  if (typeof id !== 'string' || typeof name !== 'string' || typeof created_at !== 'string') {
    return null;
  }
  return { id, name, items: parseMealTemplateItems(items), createdAt: created_at };
}

export const MEAL_TEMPLATE_LIMITS = {
  NAME_MIN_LENGTH,
  NAME_MAX_LENGTH,
  MAX_ITEMS,
  MAX_ITEM_CALORIES,
  MAX_ITEM_MACRO_G,
} as const;

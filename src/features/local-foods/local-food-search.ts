import { LOCAL_FOODS, type LocalFood } from './ukrainian-foods';

const MIN_QUERY_LENGTH = 2;
const DEFAULT_LIMIT = 8;

const APOSTROPHE_CHARS = /[’ʼ'`]/g;
// Keeps Unicode letters/digits/spaces, drops everything else (punctuation,
// quotes, parentheses) by turning it into a space — so hyphens and
// parenthetical asides never glue two words together.
const NON_WORD_CHARS = /[^\p{L}\p{N}\s]/gu;

/** Lower-cases, folds `ё`→`е` and `ґ`→`г` (common Cyrillic input-method
 * substitutes), strips apostrophes outright (so "Олів'є" and "Олів’є"
 * normalize identically regardless of which apostrophe glyph was typed),
 * turns remaining punctuation into whitespace, and collapses/trims spaces.
 * `і`/`ї` are deliberately left alone. */
export function normalizeSearchText(s: string): string {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ґ/g, 'г')
    .replace(APOSTROPHE_CHARS, '')
    .replace(NON_WORD_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wordsOf(normalized: string): string[] {
  return normalized.length > 0 ? normalized.split(' ') : [];
}

export function localFoodDisplayName(food: LocalFood, language: string): string {
  return language === 'uk' ? food.nameUk : food.nameEn;
}

interface SearchIndexEntry {
  food: LocalFood;
  normalizedNameUk: string;
  normalizedNameEn: string;
  nameWords: string[];
  aliasWords: string[];
}

function buildSearchIndex(foods: readonly LocalFood[]): SearchIndexEntry[] {
  return foods.map((food) => {
    const normalizedNameUk = normalizeSearchText(food.nameUk);
    const normalizedNameEn = normalizeSearchText(food.nameEn);
    return {
      food,
      normalizedNameUk,
      normalizedNameEn,
      nameWords: [...wordsOf(normalizedNameUk), ...wordsOf(normalizedNameEn)],
      aliasWords: food.aliases.flatMap((alias) => wordsOf(normalizeSearchText(alias))),
    };
  });
}

// Built once from the static catalogue — LOCAL_FOODS never changes at
// runtime, so there's no reason to re-normalize all ~90 entries on every
// keystroke.
const SEARCH_INDEX = buildSearchIndex(LOCAL_FOODS);

function tokenMatchesWords(token: string, words: string[]): boolean {
  return words.some((word) => word.startsWith(token));
}

/** 0 = the whole display name (interface language) starts with the query
 * as typed — the strongest possible match. 1 = every token matched a real
 * name word (Ukrainian or English), just not as a single leading prefix.
 * 2 = eligible only via `aliases` — a synonym/transliteration, not the
 * dish's own name in either language. */
function matchTier(entry: SearchIndexEntry, normalizedQuery: string, tokens: string[], language: string): 0 | 1 | 2 {
  const displayNormalized = language === 'uk' ? entry.normalizedNameUk : entry.normalizedNameEn;
  if (displayNormalized.startsWith(normalizedQuery)) {
    return 0;
  }
  return tokens.every((token) => tokenMatchesWords(token, entry.nameWords)) ? 1 : 2;
}

function compareNamesAsc(a: string, b: string): number {
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  if (lowerA < lowerB) {
    return -1;
  }
  if (lowerA > lowerB) {
    return 1;
  }
  return 0;
}

/**
 * Finds local (offline, built-in) foods matching `query`. A food is
 * eligible when EVERY whitespace-separated token of the normalized query is
 * a prefix of some word across its Ukrainian name, English name, and
 * aliases combined — so a query always searches every field regardless of
 * `language`, which only affects ranking/display (see `matchTier`,
 * `localFoodDisplayName`). Ranked by `matchTier` first, then shorter
 * display names, then alphabetically — ties never happen, so the result is
 * the same every time for the same input.
 */
export function searchLocalFoods(query: string, language: string, limit = DEFAULT_LIMIT): LocalFood[] {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length < MIN_QUERY_LENGTH) {
    return [];
  }
  const tokens = wordsOf(normalizedQuery);

  const eligible = SEARCH_INDEX.filter((entry) => {
    const allWords = [...entry.nameWords, ...entry.aliasWords];
    return tokens.every((token) => tokenMatchesWords(token, allWords));
  });

  return eligible
    .map((entry) => ({ entry, tier: matchTier(entry, normalizedQuery, tokens, language) }))
    .sort((a, b) => {
      if (a.tier !== b.tier) {
        return a.tier - b.tier;
      }
      const nameA = localFoodDisplayName(a.entry.food, language);
      const nameB = localFoodDisplayName(b.entry.food, language);
      if (nameA.length !== nameB.length) {
        return nameA.length - nameB.length;
      }
      return compareNamesAsc(nameA, nameB);
    })
    .slice(0, limit)
    .map((ranked) => ranked.entry.food);
}

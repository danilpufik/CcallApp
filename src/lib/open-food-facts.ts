import { fetch } from 'expo/fetch';

import { AppError } from '@/lib/app-error';

const USER_AGENT = 'CcallApp/1.0.0 - Calorie tracking app - Expo/React Native';
const REQUEST_TIMEOUT_MS = 10000;

const PRODUCT_FIELDS = 'code,product_name,brands,nutriments';
const SEARCH_FIELDS = 'code,product_name,brands,nutriments';

async function fetchWithTimeout(url: string, attempt = 1): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: controller.signal });
  } catch (e) {
    if (attempt < 2) {
      return fetchWithTimeout(url, attempt + 1);
    }
    if (e instanceof Error && e.name === 'AbortError') {
      throw new AppError('errors.requestTimeout');
    }
    throw new AppError('errors.noInternetConnection');
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface OffProduct {
  barcode: string;
  name: string;
  brand: string | null;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
}

function toNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

const LANGUAGE_PREFIX = /^[a-z]{2}:/;

/** Open Food Facts' search API sometimes leaves a taxonomy-style language
 * prefix (`"en:Nutella"`, `"xx:Some Brand"`) on a name/brand that should
 * have been localized — strips it and trims the result. */
export function cleanOffName(name: string): string {
  return name.replace(LANGUAGE_PREFIX, '').trim();
}

function normalizeBrand(brands: unknown): string | null {
  if (typeof brands === 'string' && brands.length > 0) {
    return cleanOffName(brands.split(',')[0]);
  }
  if (Array.isArray(brands) && brands.length > 0 && typeof brands[0] === 'string') {
    return cleanOffName(brands[0]);
  }
  return null;
}

function normalizeProduct(raw: any, fallbackBarcode: string): OffProduct | null {
  const name = raw?.product_name;
  if (typeof name !== 'string' || name.length === 0) {
    return null;
  }
  const nutriments = raw?.nutriments ?? {};
  return {
    barcode: typeof raw?.code === 'string' ? raw.code : fallbackBarcode,
    name: cleanOffName(name),
    brand: normalizeBrand(raw?.brands),
    caloriesPer100g: toNumberOrNull(nutriments['energy-kcal_100g']),
    proteinPer100g: toNumberOrNull(nutriments['proteins_100g']),
    carbsPer100g: toNumberOrNull(nutriments['carbohydrates_100g']),
    fatPer100g: toNumberOrNull(nutriments['fat_100g']),
  };
}

const MAX_REALISTIC_CALORIES_PER_100G = 900;

/** A search result is worth showing only with a real name and a plausible
 * calorie value — no name (e.g. the prefix strip left it empty) or no
 * calories at all makes it useless for logging, and anything above a
 * physically implausible 900 kcal/100g (pure fat caps out around 900) is
 * almost certainly a data-entry error, not a real food. */
export function isUsableOffProduct(product: OffProduct): boolean {
  if (product.name.trim().length === 0) {
    return false;
  }
  if (product.caloriesPer100g === null) {
    return false;
  }
  return product.caloriesPer100g >= 0 && product.caloriesPer100g <= MAX_REALISTIC_CALORIES_PER_100G;
}

function macroCompleteness(product: OffProduct): number {
  return [product.proteinPer100g, product.carbsPer100g, product.fatPer100g].filter((value) => value !== null).length;
}

/** Stable sort (ties keep the search API's own relevance order) that
 * surfaces products with a full macro breakdown first — a result missing
 * protein/carbs/fat is still usable but less useful to pick first. */
export function rankOffProducts(products: OffProduct[]): OffProduct[] {
  return [...products].sort((a, b) => macroCompleteness(b) - macroCompleteness(a));
}

function roundOrNull(value: number | null): number | null {
  return value === null ? null : Math.round(value);
}

/** OFF's search index often returns the same product multiple times (the
 * same name+brand re-submitted by different contributors, or variants whose
 * only difference is noise below a gram) — a search for "Молоко" showing
 * five near-identical "Milk" rows with nothing to tell them apart. Keyed on
 * name (case/whitespace-insensitive) + brand + per-100g values rounded to
 * the nearest whole unit, since that's also everything the row itself shows
 * the user. Keeps the FIRST occurrence (the search API's own relevance
 * order), so this must run before `rankOffProducts` re-sorts by
 * completeness. */
export function dedupeOffProducts(products: OffProduct[]): OffProduct[] {
  const seen = new Set<string>();
  const result: OffProduct[] = [];
  for (const product of products) {
    const key = JSON.stringify([
      product.name.trim().toLowerCase(),
      product.brand?.trim().toLowerCase() ?? null,
      roundOrNull(product.caloriesPer100g),
      roundOrNull(product.proteinPer100g),
      roundOrNull(product.carbsPer100g),
      roundOrNull(product.fatPer100g),
    ]);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(product);
  }
  return result;
}

export async function getProductByBarcode(barcode: string): Promise<OffProduct | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}?fields=${PRODUCT_FIELDS}`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new AppError(response.status >= 500 ? 'errors.serviceUnavailable' : 'errors.productFetchFailed');
  }
  const data = await response.json();
  if (data.status !== 1 || !data.product) {
    return null;
  }
  return normalizeProduct(data.product, barcode);
}

export async function searchProductsByName(query: string, pageSize = 20): Promise<OffProduct[]> {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=${pageSize}&fields=${SEARCH_FIELDS}`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new AppError(response.status >= 500 ? 'errors.serviceUnavailable' : 'errors.productFetchFailed');
  }
  const data = await response.json();
  const hits: any[] = Array.isArray(data.hits) ? data.hits : [];
  const products = hits
    .map((hit) => normalizeProduct(hit, typeof hit.code === 'string' ? hit.code : ''))
    .filter((product): product is OffProduct => product !== null && isUsableOffProduct(product));
  return rankOffProducts(dedupeOffProducts(products));
}

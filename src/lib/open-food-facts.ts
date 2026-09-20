import { fetch } from 'expo/fetch';

const USER_AGENT = 'CcallApp/1.0.0 - Calorie tracking app - Expo/React Native';

const PRODUCT_FIELDS = 'code,product_name,brands,nutriments';
const SEARCH_FIELDS = 'code,product_name,brands,nutriments';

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

function normalizeBrand(brands: unknown): string | null {
  if (typeof brands === 'string' && brands.length > 0) {
    return brands.split(',')[0].trim();
  }
  if (Array.isArray(brands) && brands.length > 0 && typeof brands[0] === 'string') {
    return brands[0];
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
    name,
    brand: normalizeBrand(raw?.brands),
    caloriesPer100g: toNumberOrNull(nutriments['energy-kcal_100g']),
    proteinPer100g: toNumberOrNull(nutriments['proteins_100g']),
    carbsPer100g: toNumberOrNull(nutriments['carbohydrates_100g']),
    fatPer100g: toNumberOrNull(nutriments['fat_100g']),
  };
}

export async function getProductByBarcode(barcode: string): Promise<OffProduct | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}?fields=${PRODUCT_FIELDS}`;
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) {
    throw new Error(`Open Food Facts: HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data.status !== 1 || !data.product) {
    return null;
  }
  return normalizeProduct(data.product, barcode);
}

export async function searchProductsByName(query: string, pageSize = 20): Promise<OffProduct[]> {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=${pageSize}&fields=${SEARCH_FIELDS}`;
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) {
    throw new Error(`Open Food Facts: HTTP ${response.status}`);
  }
  const data = await response.json();
  const hits: any[] = Array.isArray(data.hits) ? data.hits : [];
  return hits
    .map((hit) => normalizeProduct(hit, typeof hit.code === 'string' ? hit.code : ''))
    .filter((product): product is OffProduct => product !== null);
}

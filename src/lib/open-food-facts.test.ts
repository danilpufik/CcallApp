import { cleanOffName, dedupeOffProducts, isUsableOffProduct, rankOffProducts, type OffProduct } from './open-food-facts';

function makeProduct(overrides: Partial<OffProduct> = {}): OffProduct {
  return {
    barcode: '0000000000000',
    name: 'Milk',
    brand: 'Acme',
    caloriesPer100g: 60,
    proteinPer100g: 3.2,
    carbsPer100g: 4.8,
    fatPer100g: 3.6,
    ...overrides,
  };
}

describe('cleanOffName', () => {
  it('strips a 2-letter language prefix', () => {
    expect(cleanOffName('en:Nutella')).toBe('Nutella');
    expect(cleanOffName('xx:Some Brand')).toBe('Some Brand');
  });

  it('trims surrounding whitespace after stripping', () => {
    expect(cleanOffName('en: Nutella ')).toBe('Nutella');
  });

  it('leaves a name without a prefix untouched', () => {
    expect(cleanOffName('Nutella')).toBe('Nutella');
  });

  it('does not strip a 3-letter prefix (not a language code)', () => {
    expect(cleanOffName('abc:thing')).toBe('abc:thing');
  });
});

describe('isUsableOffProduct', () => {
  it('is usable with a name and a plausible calorie value', () => {
    expect(isUsableOffProduct(makeProduct())).toBe(true);
  });

  it('rejects an empty name', () => {
    expect(isUsableOffProduct(makeProduct({ name: '' }))).toBe(false);
    expect(isUsableOffProduct(makeProduct({ name: '   ' }))).toBe(false);
  });

  it('rejects a missing calorie value', () => {
    expect(isUsableOffProduct(makeProduct({ caloriesPer100g: null }))).toBe(false);
  });

  it('accepts 0 kcal/100g (e.g. water)', () => {
    expect(isUsableOffProduct(makeProduct({ caloriesPer100g: 0 }))).toBe(true);
  });

  it('accepts exactly the 900 kcal/100g boundary', () => {
    expect(isUsableOffProduct(makeProduct({ caloriesPer100g: 900 }))).toBe(true);
  });

  it('rejects an unrealistic calorie value above 900/100g', () => {
    expect(isUsableOffProduct(makeProduct({ caloriesPer100g: 901 }))).toBe(false);
    expect(isUsableOffProduct(makeProduct({ caloriesPer100g: 5000 }))).toBe(false);
  });

  it('rejects a negative calorie value', () => {
    expect(isUsableOffProduct(makeProduct({ caloriesPer100g: -10 }))).toBe(false);
  });
});

describe('rankOffProducts', () => {
  it('sorts full-macro products ahead of partial ones', () => {
    const partial = makeProduct({ barcode: 'partial', proteinPer100g: null });
    const full = makeProduct({ barcode: 'full' });
    expect(rankOffProducts([partial, full]).map((p) => p.barcode)).toEqual(['full', 'partial']);
  });

  it('is a stable sort — equal completeness keeps the original relative order', () => {
    const a = makeProduct({ barcode: 'a' });
    const b = makeProduct({ barcode: 'b' });
    expect(rankOffProducts([a, b]).map((p) => p.barcode)).toEqual(['a', 'b']);
  });

  it('does not mutate the input array', () => {
    const partial = makeProduct({ barcode: 'partial', proteinPer100g: null });
    const full = makeProduct({ barcode: 'full' });
    const input = [partial, full];
    rankOffProducts(input);
    expect(input).toEqual([partial, full]);
  });
});

describe('dedupeOffProducts', () => {
  it('drops an exact repeat (same name, brand, and per-100g values)', () => {
    const a = makeProduct({ barcode: 'a' });
    const b = makeProduct({ barcode: 'b' });
    expect(dedupeOffProducts([a, b]).map((p) => p.barcode)).toEqual(['a']);
  });

  it('is case/whitespace-insensitive on name and brand', () => {
    const a = makeProduct({ barcode: 'a', name: 'Milk', brand: 'Acme' });
    const b = makeProduct({ barcode: 'b', name: '  milk ', brand: ' ACME' });
    expect(dedupeOffProducts([a, b]).map((p) => p.barcode)).toEqual(['a']);
  });

  it('treats per-100g values rounded to the same whole number as a duplicate', () => {
    const a = makeProduct({ barcode: 'a', caloriesPer100g: 60.2 });
    const b = makeProduct({ barcode: 'b', caloriesPer100g: 59.6 });
    expect(dedupeOffProducts([a, b]).map((p) => p.barcode)).toEqual(['a']);
  });

  it('does NOT merge different brands with identical values', () => {
    const a = makeProduct({ barcode: 'a', brand: 'Acme' });
    const b = makeProduct({ barcode: 'b', brand: 'Other' });
    expect(dedupeOffProducts([a, b]).map((p) => p.barcode)).toEqual(['a', 'b']);
  });

  it('does NOT merge products with different calorie values', () => {
    const a = makeProduct({ barcode: 'a', caloriesPer100g: 60 });
    const b = makeProduct({ barcode: 'b', caloriesPer100g: 120 });
    expect(dedupeOffProducts([a, b]).map((p) => p.barcode)).toEqual(['a', 'b']);
  });

  it('keeps the first occurrence (original relevance order), not the last', () => {
    const first = makeProduct({ barcode: 'first' });
    const second = makeProduct({ barcode: 'second' });
    expect(dedupeOffProducts([first, second]).map((p) => p.barcode)).toEqual(['first']);
    expect(dedupeOffProducts([second, first]).map((p) => p.barcode)).toEqual(['second']);
  });

  it('does not mutate the input array', () => {
    const a = makeProduct({ barcode: 'a' });
    const b = makeProduct({ barcode: 'b', brand: 'Other' });
    const input = [a, b];
    dedupeOffProducts(input);
    expect(input).toEqual([a, b]);
  });

  it('treats null brand as distinct from a brand that happens to say "null"', () => {
    const noBrand = makeProduct({ barcode: 'no-brand', brand: null });
    const literalNullBrand = makeProduct({ barcode: 'literal-null', brand: 'null' });
    expect(dedupeOffProducts([noBrand, literalNullBrand]).map((p) => p.barcode)).toEqual(['no-brand', 'literal-null']);
  });
});

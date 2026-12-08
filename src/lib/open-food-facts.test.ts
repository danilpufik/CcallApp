import { cleanOffName, isUsableOffProduct, rankOffProducts, type OffProduct } from './open-food-facts';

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

import { isValidFoodName, parseCaloriesPer100g, parseMacroPer100g } from './custom-food-form';

describe('isValidFoodName', () => {
  it('accepts a normal name', () => {
    expect(isValidFoodName('Oatmeal')).toBe(true);
  });

  it('rejects an empty or whitespace-only name', () => {
    expect(isValidFoodName('')).toBe(false);
    expect(isValidFoodName('   ')).toBe(false);
  });

  it('rejects a name longer than 200 characters', () => {
    expect(isValidFoodName('a'.repeat(201))).toBe(false);
  });

  it('accepts a name exactly 200 characters long', () => {
    expect(isValidFoodName('a'.repeat(200))).toBe(true);
  });
});

describe('parseCaloriesPer100g', () => {
  it('accepts a value within range', () => {
    expect(parseCaloriesPer100g('380.5')).toBe(380.5);
  });

  it('accepts the boundary value 2000', () => {
    expect(parseCaloriesPer100g('2000')).toBe(2000);
  });

  it('rejects a value above 2000', () => {
    expect(parseCaloriesPer100g('2000.1')).toBeNull();
  });

  it('rejects invalid text', () => {
    expect(parseCaloriesPer100g('abc')).toBeNull();
  });
});

describe('parseMacroPer100g', () => {
  it('accepts a value within range', () => {
    expect(parseMacroPer100g('13.5')).toBe(13.5);
  });

  it('accepts the boundary value 1000', () => {
    expect(parseMacroPer100g('1000')).toBe(1000);
  });

  it('rejects a value above 1000', () => {
    expect(parseMacroPer100g('1000.1')).toBeNull();
  });

  it('accepts zero', () => {
    expect(parseMacroPer100g('0')).toBe(0);
  });
});

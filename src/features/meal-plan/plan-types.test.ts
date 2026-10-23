import { parseMealPlanRow } from './plan-types';

const BASE_ROW = {
  id: 'p1',
  user_id: 'u1',
  recipe_id: 'r1',
  date: '2026-10-19',
  meal_type: 'lunch',
  servings: 1.5,
  created_at: '2026-10-18T00:00:00.000Z',
};

describe('parseMealPlanRow', () => {
  it('parses a well-formed row', () => {
    expect(parseMealPlanRow(BASE_ROW)).toEqual({
      id: 'p1',
      user_id: 'u1',
      recipe_id: 'r1',
      date: '2026-10-19',
      meal_type: 'lunch',
      servings: 1.5,
      created_at: '2026-10-18T00:00:00.000Z',
    });
  });

  it('coerces a string servings value (PostgREST numeric-as-string)', () => {
    const row = parseMealPlanRow({ ...BASE_ROW, servings: '2.5' });
    expect(row?.servings).toBe(2.5);
  });

  it('rejects the whole row for an invalid meal_type (no sensible default to fall back to)', () => {
    expect(parseMealPlanRow({ ...BASE_ROW, meal_type: 'brunch' })).toBeNull();
  });

  it('rejects the whole row for servings out of the 0.5-10 range', () => {
    expect(parseMealPlanRow({ ...BASE_ROW, servings: 0.2 })).toBeNull();
    expect(parseMealPlanRow({ ...BASE_ROW, servings: 11 })).toBeNull();
  });

  it('rejects the whole row for a non-string servings that is not numeric either', () => {
    expect(parseMealPlanRow({ ...BASE_ROW, servings: 'not-a-number' })).toBeNull();
  });

  it('rejects the whole row for a malformed date', () => {
    expect(parseMealPlanRow({ ...BASE_ROW, date: '10/19/2026' })).toBeNull();
    expect(parseMealPlanRow({ ...BASE_ROW, date: 20261019 })).toBeNull();
  });

  it('rejects the whole row when a required id field is missing', () => {
    expect(parseMealPlanRow({ ...BASE_ROW, recipe_id: undefined })).toBeNull();
  });

  it('rejects a non-object input', () => {
    expect(parseMealPlanRow(null)).toBeNull();
    expect(parseMealPlanRow('row')).toBeNull();
    expect(parseMealPlanRow(42)).toBeNull();
  });
});

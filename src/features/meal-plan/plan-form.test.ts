import { isValidPlanDate, isValidPlanMealType, isValidPlanServings } from './plan-form';

describe('isValidPlanServings', () => {
  it('accepts the lower bound (0.5)', () => expect(isValidPlanServings(0.5)).toBe(true));
  it('accepts the upper bound (10)', () => expect(isValidPlanServings(10)).toBe(true));
  it('accepts a value on the 0.5 step (2.5)', () => expect(isValidPlanServings(2.5)).toBe(true));
  it('rejects below the lower bound (0.4)', () => expect(isValidPlanServings(0.4)).toBe(false));
  it('rejects above the upper bound (10.5)', () => expect(isValidPlanServings(10.5)).toBe(false));
  it('rejects a value off the 0.5 step (1.3)', () => expect(isValidPlanServings(1.3)).toBe(false));
});

describe('isValidPlanMealType', () => {
  it.each(['breakfast', 'lunch', 'dinner', 'snack'])('accepts %s', (value) => {
    expect(isValidPlanMealType(value)).toBe(true);
  });
  it('rejects an unknown meal type', () => expect(isValidPlanMealType('brunch')).toBe(false));
  it('rejects an empty string', () => expect(isValidPlanMealType('')).toBe(false));
});

describe('isValidPlanDate', () => {
  it('accepts a well-formed calendar date', () => expect(isValidPlanDate('2026-10-19')).toBe(true));
  it('rejects a wrong-shaped string', () => expect(isValidPlanDate('19/10/2026')).toBe(false));
  it('rejects an impossible calendar date (Feb 30)', () => expect(isValidPlanDate('2026-02-30')).toBe(false));
  it('rejects a non-existent month', () => expect(isValidPlanDate('2026-13-01')).toBe(false));
});

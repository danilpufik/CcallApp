import { defaultMealTypeForHour } from './default-meal';

describe('defaultMealTypeForHour', () => {
  it('returns breakfast for 0 (midnight)', () => expect(defaultMealTypeForHour(0)).toBe('breakfast'));
  it('returns breakfast for 10 (just before the lunch boundary)', () => expect(defaultMealTypeForHour(10)).toBe('breakfast'));
  it('returns lunch at the 11 boundary', () => expect(defaultMealTypeForHour(11)).toBe('lunch'));
  it('returns lunch for 15 (just before the dinner boundary)', () => expect(defaultMealTypeForHour(15)).toBe('lunch'));
  it('returns dinner at the 16 boundary', () => expect(defaultMealTypeForHour(16)).toBe('dinner'));
  it('returns dinner for 20 (last dinner hour)', () => expect(defaultMealTypeForHour(20)).toBe('dinner'));
  it('returns snack at the 21 boundary', () => expect(defaultMealTypeForHour(21)).toBe('snack'));
  it('returns snack for 23 (last hour of the day)', () => expect(defaultMealTypeForHour(23)).toBe('snack'));
  it('returns snack for an out-of-range negative hour instead of throwing', () => expect(defaultMealTypeForHour(-1)).toBe('snack'));
  it('returns snack for an out-of-range hour above 23 instead of throwing', () => expect(defaultMealTypeForHour(24)).toBe('snack'));
});

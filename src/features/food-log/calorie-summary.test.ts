import { getCalorieSummary } from './calorie-summary';

describe('getCalorieSummary', () => {
  it('returns "none" when target is 0', () => {
    expect(getCalorieSummary(500, 0)).toEqual({ state: 'none', value: 0 });
  });

  it('returns "none" for a negative target', () => {
    expect(getCalorieSummary(500, -100)).toEqual({ state: 'none', value: 0 });
  });

  it('returns "left" with the remaining amount below target', () => {
    expect(getCalorieSummary(1240, 2000)).toEqual({ state: 'left', value: 760 });
  });

  it('returns "left" with value 0 when consumed exactly equals target', () => {
    expect(getCalorieSummary(2000, 2000)).toEqual({ state: 'left', value: 0 });
  });

  it('returns "over" with the overage amount above target', () => {
    expect(getCalorieSummary(2300, 2000)).toEqual({ state: 'over', value: 300 });
  });

  it('returns "left" for a negative consumed value (treated as under target)', () => {
    expect(getCalorieSummary(-50, 2000)).toEqual({ state: 'left', value: 2050 });
  });
});

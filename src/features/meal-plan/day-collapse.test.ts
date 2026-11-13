import { isDayCollapsedByDefault } from './day-collapse';

describe('isDayCollapsedByDefault', () => {
  it('collapses an empty day that is not today', () => {
    expect(isDayCollapsedByDefault(0, false)).toBe(true);
  });

  it('does not collapse an empty day that is today', () => {
    expect(isDayCollapsedByDefault(0, true)).toBe(false);
  });

  it('does not collapse a day with entries, even if not today', () => {
    expect(isDayCollapsedByDefault(3, false)).toBe(false);
  });

  it('does not collapse today even with entries', () => {
    expect(isDayCollapsedByDefault(3, true)).toBe(false);
  });
});

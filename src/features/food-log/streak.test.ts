import { computeStreak } from './streak';

const TODAY = '2026-03-15';

describe('computeStreak', () => {
  it('returns 0 for an empty list', () => {
    expect(computeStreak([], TODAY)).toBe(0);
  });

  it('returns 1 when only today has a record', () => {
    expect(computeStreak([TODAY], TODAY)).toBe(1);
  });

  it('counts a run of consecutive days ending today', () => {
    expect(computeStreak(['2026-03-13', '2026-03-14', TODAY], TODAY)).toBe(3);
  });

  it('stops at a gap', () => {
    // 03-13 is isolated; 03-14 is missing; only today counts.
    expect(computeStreak(['2026-03-13', TODAY], TODAY)).toBe(1);
  });

  it('counts from yesterday when today has no record yet, without resetting to 0', () => {
    expect(computeStreak(['2026-03-13', '2026-03-14'], TODAY)).toBe(2);
  });

  it('returns 0 when yesterday also has no record (streak genuinely broken)', () => {
    expect(computeStreak(['2026-03-12'], TODAY)).toBe(0);
  });

  it('crosses a month boundary correctly', () => {
    const today = '2026-03-01';
    expect(computeStreak(['2026-02-27', '2026-02-28', today], today)).toBe(3);
  });

  it('ignores duplicate dates', () => {
    expect(computeStreak([TODAY, TODAY, TODAY], TODAY)).toBe(1);
  });

  it('ignores dates after today', () => {
    expect(computeStreak(['2026-03-16', TODAY], TODAY)).toBe(1);
  });
});

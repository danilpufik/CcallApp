import { getWeekStart, shiftWeek, weekDates } from './week';

describe('getWeekStart', () => {
  it('returns the same date when it is already a Monday', () => {
    expect(getWeekStart('2026-10-26')).toBe('2026-10-26');
  });

  it('returns Monday for a Tuesday mid-week', () => {
    expect(getWeekStart('2026-10-20')).toBe('2026-10-19');
  });

  it('returns Monday for a Friday', () => {
    expect(getWeekStart('2026-10-23')).toBe('2026-10-19');
  });

  it('treats Sunday as the LAST day of its week, not the first', () => {
    // 2026-10-25 is a Sunday; its week starts on the preceding Monday
    // (2026-10-19), not on itself and not on the following Monday.
    expect(getWeekStart('2026-10-25')).toBe('2026-10-19');
  });

  it('crosses a month boundary correctly (Feb 2 2026, a Monday, is unaffected by Jan)', () => {
    expect(getWeekStart('2026-02-04')).toBe('2026-02-02');
  });

  it('crosses a year boundary correctly (first Thursday of 2026 belongs to a week starting in 2025)', () => {
    expect(getWeekStart('2026-01-01')).toBe('2025-12-29');
    expect(getWeekStart('2026-01-04')).toBe('2025-12-29');
  });

  it('is stable across the DST transition weeks (Europe spring-forward / fall-back Sundays)', () => {
    // 2026-03-29 (spring-forward) and 2026-10-25 (fall-back) are both
    // Sundays; their weeks must still start on the preceding Monday.
    expect(getWeekStart('2026-03-29')).toBe('2026-03-23');
    expect(getWeekStart('2026-10-25')).toBe('2026-10-19');
  });
});

describe('weekDates', () => {
  it('returns exactly 7 dates, Monday through Sunday', () => {
    expect(weekDates('2026-10-19')).toEqual([
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
    ]);
  });

  it('crosses the year boundary correctly', () => {
    expect(weekDates('2025-12-29')).toEqual([
      '2025-12-29',
      '2025-12-30',
      '2025-12-31',
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
    ]);
  });

  it('spans the DST spring-forward Sunday without skipping or duplicating a day', () => {
    expect(weekDates('2026-03-23')).toEqual([
      '2026-03-23',
      '2026-03-24',
      '2026-03-25',
      '2026-03-26',
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
    ]);
  });
});

describe('shiftWeek', () => {
  it('shifts forward by exactly 7 days for +1', () => {
    expect(shiftWeek('2026-10-19', 1)).toBe('2026-10-26');
  });

  it('shifts backward by exactly 7 days for -1', () => {
    expect(shiftWeek('2026-10-19', -1)).toBe('2026-10-12');
  });

  it('shifting by 0 is the identity', () => {
    expect(shiftWeek('2026-10-19', 0)).toBe('2026-10-19');
  });

  it('shifts across the DST fall-back weekend without drifting a day', () => {
    // Week of 2026-10-19 contains the fall-back Sunday (2026-10-25);
    // shifting forward one week must land exactly on 2026-10-26, not
    // 2026-10-25 or 2026-10-27.
    expect(shiftWeek('2026-10-19', 1)).toBe('2026-10-26');
  });
});

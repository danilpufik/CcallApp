import { computeStreak } from './streak';

const TODAY = '2026-03-05';

describe('computeStreak', () => {
  it('returns none for an empty history', () => {
    expect(computeStreak([], TODAY)).toEqual({
      current: 0,
      longest: 0,
      loggedToday: false,
      state: 'none',
      graceUsedOn: null,
      graceAvailable: false,
    });
  });

  it('a single day logged today', () => {
    const result = computeStreak([TODAY], TODAY);
    expect(result.current).toBe(1);
    expect(result.longest).toBe(1);
    expect(result.loggedToday).toBe(true);
    expect(result.state).toBe('active-logged');
  });

  it('consecutive days ending today', () => {
    const dates = ['2026-03-03', '2026-03-04', '2026-03-05'];
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(3);
    expect(result.longest).toBe(3);
    expect(result.state).toBe('active-logged');
  });

  it('today not logged yet keeps the streak alive as pending', () => {
    const dates = ['2026-03-03', '2026-03-04'];
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(2);
    expect(result.loggedToday).toBe(false);
    expect(result.state).toBe('active-pending');
  });

  it('forgives yesterday when the day before it is logged and today is pending', () => {
    // 03-03 logged, 03-04 (yesterday) missed, today (03-05) not logged yet.
    const dates = ['2026-03-03'];
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(1);
    expect(result.state).toBe('active-pending');
    expect(result.graceUsedOn).toBe('2026-03-04');
    expect(result.graceAvailable).toBe(false);
  });

  it('breaks the streak on two missed days in a row', () => {
    // 03-01 logged, 03-02 and 03-03 missed, 03-04 logged, today logged.
    const dates = ['2026-03-01', '2026-03-04', TODAY];
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(2); // only 03-04 and today
    expect(result.longest).toBe(2);
  });

  it('a second grace day within 7 days of the first breaks the streak', () => {
    // 02-24 logged, 02-25 forgiven, 02-26..03-01 logged, 03-02 forgiven? -> too close to 02-25, breaks.
    const dates = ['2026-02-24', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-03', '2026-03-04', TODAY];
    const result = computeStreak(dates, TODAY);
    // 02-25 forgiven (prev 02-24 logged, next 02-26 logged, window clear).
    // 03-02 missed: prev 03-01 logged, next 03-03 logged, but window
    // [02-24..03-02] still contains 02-25 (forgiven) -> NOT forgivable -> break.
    // Surviving run: 03-03, 03-04, today = 3 days.
    expect(result.current).toBe(3);
  });

  it('a grace day is allowed again once 7+ days have passed since the previous one', () => {
    const dates = [
      '2026-02-16',
      '2026-02-18',
      '2026-02-19',
      '2026-02-20',
      '2026-02-21',
      '2026-02-22',
      '2026-02-23',
      '2026-02-24',
      '2026-02-26',
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
      '2026-03-04',
      TODAY,
    ];
    // 02-17 forgiven (prev 02-16 logged, next 02-18 logged).
    // 02-25 missed: prev 02-24 logged, next 02-26 logged, window [02-19..02-25]
    // doesn't include 02-17 -> forgivable again.
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(16); // every day logged except the two forgiven ones
    expect(result.graceUsedOn).toBe('2026-02-25');
  });

  it('a missed day with no logged day right before it is never forgiven', () => {
    // 02-28 logged, 03-01 and 03-02 both missed (rule (a) fails for 03-02:
    // the day right before it, 03-01, was itself never logged), 03-03
    // restarts a fresh run through today.
    const dates = ['2026-02-28', '2026-03-03', '2026-03-04', TODAY];
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(3); // 03-03, 03-04, today — 02-28 is a separate, closed-out run
    expect(result.longest).toBe(3);
  });

  it('only scans from the earliest logged date — nothing before it counts as missed', () => {
    const dates = ['2026-03-04', TODAY];
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(2);
    expect(result.longest).toBe(2);
  });

  it('drops duplicate and invalid dates', () => {
    const dates = [TODAY, TODAY, 'not-a-date', '2026-02-30', '2026-03-04', '2026-03-04'];
    const result = computeStreak(dates, TODAY);
    expect(result.current).toBe(2);
  });

  it('counts correctly across a month/year boundary', () => {
    const dates = ['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02'];
    const result = computeStreak(dates, '2026-01-02');
    expect(result.current).toBe(4);
    expect(result.state).toBe('active-logged');
  });

  it('counts correctly across the Europe/Kyiv DST spring-forward transition', () => {
    const dates = ['2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30'];
    const result = computeStreak(dates, '2026-03-30');
    expect(result.current).toBe(4);
  });

  it('counts correctly across the Europe/Kyiv DST fall-back transition', () => {
    const dates = ['2026-10-24', '2026-10-25', '2026-10-26'];
    const result = computeStreak(dates, '2026-10-26');
    expect(result.current).toBe(3);
  });

  it('longest can exceed the current streak', () => {
    const dates = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05', TODAY];
    const result = computeStreak(dates, TODAY);
    expect(result.longest).toBe(5);
    expect(result.current).toBe(1);
  });

  it('is deterministic for the same input', () => {
    const dates = ['2026-03-01', '2026-03-03', '2026-03-04', TODAY];
    expect(computeStreak(dates, TODAY)).toEqual(computeStreak(dates, TODAY));
  });

  it('does not mutate the input array', () => {
    const dates = ['2026-03-04', TODAY];
    const copy = [...dates];
    computeStreak(dates, TODAY);
    expect(dates).toEqual(copy);
  });
});

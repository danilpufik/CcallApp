import { hasRecordsByDay, weekDays } from './week-strip';

describe('weekDays', () => {
  it('returns the 7 Mon..Sun dates of the week containing the given date', () => {
    // 2026-12-08 is a Tuesday.
    expect(weekDays('2026-12-08')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
  });

  it('is the same week regardless of which day of it is passed in', () => {
    expect(weekDays('2026-12-07')).toEqual(weekDays('2026-12-13'));
  });
});

describe('hasRecordsByDay', () => {
  const dates = ['2026-12-07', '2026-12-08', '2026-12-09'];

  it('marks only the dates present in the logs as true', () => {
    const result = hasRecordsByDay([{ date: '2026-12-08' }], dates);
    expect(result).toEqual({
      '2026-12-07': false,
      '2026-12-08': true,
      '2026-12-09': false,
    });
  });

  it('dedupes multiple entries on the same day', () => {
    const result = hasRecordsByDay(
      [{ date: '2026-12-08' }, { date: '2026-12-08' }, { date: '2026-12-08' }],
      dates
    );
    expect(result['2026-12-08']).toBe(true);
    expect(Object.keys(result)).toHaveLength(3);
  });

  it('returns all false for an empty log list', () => {
    const result = hasRecordsByDay([], dates);
    expect(result).toEqual({
      '2026-12-07': false,
      '2026-12-08': false,
      '2026-12-09': false,
    });
  });

  it('ignores log dates outside the requested range', () => {
    const result = hasRecordsByDay([{ date: '2099-01-01' }], dates);
    expect(Object.values(result).every((v) => v === false)).toBe(true);
  });
});

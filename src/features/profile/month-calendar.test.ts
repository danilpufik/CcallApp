import { buildMonthCalendar } from './month-calendar';

describe('buildMonthCalendar', () => {
  it('handles a leap-year February (29 days)', () => {
    const calendar = buildMonthCalendar([], '2024-02-15');
    expect(calendar.daysInMonth).toBe(29);
    expect(calendar.cells).toHaveLength(29);
    expect(calendar.cells[28]!.day).toBe(29);
  });

  it('handles a non-leap-year February (28 days)', () => {
    const calendar = buildMonthCalendar([], '2023-02-15');
    expect(calendar.daysInMonth).toBe(28);
    expect(calendar.cells).toHaveLength(28);
  });

  it('handles a 30-day month', () => {
    const calendar = buildMonthCalendar([], '2024-04-15');
    expect(calendar.daysInMonth).toBe(30);
  });

  it('handles a 31-day month', () => {
    const calendar = buildMonthCalendar([], '2023-12-15');
    expect(calendar.daysInMonth).toBe(31);
  });

  it('computes leadingBlanks = 0 when the 1st falls on Monday', () => {
    // 2024-04-01 is a Monday.
    const calendar = buildMonthCalendar([], '2024-04-15');
    expect(calendar.leadingBlanks).toBe(0);
  });

  it('computes leadingBlanks = 6 when the 1st falls on Sunday', () => {
    // 2023-10-01 is a Sunday.
    const calendar = buildMonthCalendar([], '2023-10-15');
    expect(calendar.leadingBlanks).toBe(6);
  });

  it('computes leadingBlanks = 4 when the 1st falls on Friday', () => {
    // 2023-12-01 is a Friday — Mon=0 ... Fri=4.
    const calendar = buildMonthCalendar([], '2023-12-15');
    expect(calendar.leadingBlanks).toBe(4);
  });

  it('sets elapsedDays and isToday correctly when today is the 1st', () => {
    const calendar = buildMonthCalendar([], '2024-04-01');
    expect(calendar.elapsedDays).toBe(1);
    expect(calendar.cells[0]!.isToday).toBe(true);
    expect(calendar.cells[0]!.status).toBe('empty');
    expect(calendar.cells[1]!.isToday).toBe(false);
    expect(calendar.cells[1]!.status).toBe('future');
    expect(calendar.cells[29]!.status).toBe('future');
  });

  it('sets elapsedDays and leaves no future cells when today is the last day of the month', () => {
    const calendar = buildMonthCalendar([], '2024-02-29');
    expect(calendar.elapsedDays).toBe(29);
    expect(calendar.cells[28]!.isToday).toBe(true);
    expect(calendar.cells.some((cell) => cell.status === 'future')).toBe(false);
  });

  it('marks today as empty (not future) when today has no log yet', () => {
    const calendar = buildMonthCalendar([], '2024-04-15');
    const today = calendar.cells[14]!;
    expect(today.isToday).toBe(true);
    expect(today.status).toBe('empty');
  });

  it('marks a past logged day as logged and a past unlogged day as empty', () => {
    const calendar = buildMonthCalendar(['2024-04-03', '2024-04-05'], '2024-04-15');
    expect(calendar.cells[2]!.status).toBe('logged'); // day 3
    expect(calendar.cells[3]!.status).toBe('empty'); // day 4
    expect(calendar.cells[4]!.status).toBe('logged'); // day 5
  });

  it('counts loggedCount only for dates within the current calendar month', () => {
    const calendar = buildMonthCalendar(['2024-03-31', '2024-04-01', '2024-04-02', '2024-05-01'], '2024-04-15');
    expect(calendar.loggedCount).toBe(2);
  });

  it('returns zero loggedCount and all-empty-or-future cells for a brand-new user', () => {
    const calendar = buildMonthCalendar([], '2024-04-10');
    expect(calendar.loggedCount).toBe(0);
    expect(calendar.cells.filter((cell) => cell.status === 'logged')).toHaveLength(0);
  });
});

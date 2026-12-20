export type MonthCalendarCellStatus = 'logged' | 'empty' | 'future';

export interface MonthCalendarCell {
  day: number;
  date: string;
  status: MonthCalendarCellStatus;
  isToday: boolean;
}

export interface MonthCalendar {
  year: number;
  month: number;
  /** Empty slots before day 1, so the grid's first real cell lands under the
   * right weekday column — week starts Monday for every language (one fixed
   * rule, not locale-dependent). */
  leadingBlanks: number;
  daysInMonth: number;
  /** `today`'s day-of-month number (1…31) — not a count of days, despite
   * the name; the "X з Y днів" header reads `loggedCount` over this. */
  elapsedDays: number;
  /** Logged dates within this calendar month only — a date from the window
   * that spills into the previous month is not counted here. */
  loggedCount: number;
  cells: MonthCalendarCell[];
}

function daysInMonth(year: number, month: number): number {
  // Day 0 of the *next* month is the last day of `month` — avoids a
  // hand-rolled leap-year/30-vs-31 table.
  return new Date(year, month, 0).getDate();
}

/** 0 = Monday … 6 = Sunday, regardless of locale (JS's own `getDay()` is
 * 0 = Sunday). */
function mondayFirstWeekday(year: number, month: number, day: number): number {
  const jsDay = new Date(year, month - 1, day).getDay();
  return (jsDay + 6) % 7;
}

/**
 * Builds the current calendar month's grid from a list of logged dates
 * ('YYYY-MM-DD') and today's date ('YYYY-MM-DD') — both already local
 * strings (see `getLocalDateString`), never `Date`/UTC math, so a day never
 * shifts at a timezone's midnight boundary.
 */
export function buildMonthCalendar(loggedDates: readonly string[], today: string): MonthCalendar {
  const [yearStr, monthStr, todayDayStr] = today.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const todayDay = Number(todayDayStr);

  const totalDays = daysInMonth(year, month);
  const leadingBlanks = mondayFirstWeekday(year, month, 1);
  const monthPrefix = `${yearStr}-${monthStr}-`;
  const loggedSet = new Set(loggedDates.filter((date) => date.startsWith(monthPrefix)));

  const cells: MonthCalendarCell[] = [];
  for (let day = 1; day <= totalDays; day++) {
    const date = `${monthPrefix}${String(day).padStart(2, '0')}`;
    cells.push({
      day,
      date,
      status: day > todayDay ? 'future' : loggedSet.has(date) ? 'logged' : 'empty',
      isToday: day === todayDay,
    });
  }

  return {
    year,
    month,
    leadingBlanks,
    daysInMonth: totalDays,
    elapsedDays: todayDay,
    loggedCount: loggedSet.size,
    cells,
  };
}

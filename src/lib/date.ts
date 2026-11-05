export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateString: string, delta: number): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + delta);
  return getLocalDateString(date);
}

export function formatDisplayDate(dateString: string, t?: (key: string) => string): string {
  const today = getLocalDateString();
  if (dateString === today) return t ? t('today.tabLabel') : 'Сьогодні';
  if (dateString === addDays(today, -1)) return t ? t('today.yesterdayLabel') : 'Вчора';
  const [year, month, day] = dateString.split('-');
  return `${day}.${month}.${year}`;
}

/**
 * "Monday, October 5" style long date, capitalized (some locales, e.g. uk,
 * lowercase the weekday by default). Built from the date's UTC components —
 * never the machine's local timezone — so the result can't shift a day
 * depending on where the app runs. Falls back to the same DD.MM.YYYY shape
 * as formatDisplayDate for anything Intl can't format (a malformed date
 * string, or an invalid `language` tag) rather than throwing.
 */
export function formatLongDate(dateString: string, language: string): string {
  try {
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    const formatted = new Intl.DateTimeFormat(language, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(date);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    const [year, month, day] = dateString.split('-');
    return `${day}.${month}.${year}`;
  }
}

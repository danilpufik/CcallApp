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

/**
 * Parses this app's one date-entry format ("DD.MM.YYYY" — matching
 * `formatDisplayDate`'s own fallback shape) into a canonical 'YYYY-MM-DD',
 * or `null` if it isn't a real calendar date. `Date`'s constructor silently
 * clamps an out-of-range day/month (31.02 becomes 03.03) instead of
 * rejecting it — round-tripping the parsed components back out catches that.
 */
export function parseDisplayDate(text: string): string | null {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text.trim());
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return getLocalDateString(date);
}

export type WeightLogDatePreset = 'today' | 'yesterday' | 'other';

/**
 * Resolves the "Today / Yesterday / Other date" choice into a canonical
 * 'YYYY-MM-DD', or `null` when it isn't resolvable (an unparseable "other"
 * date) or not allowed (any date after `today` — there's nothing to weigh
 * yet in the future).
 */
export function resolveWeightLogDate(preset: WeightLogDatePreset, customText: string, today: string = getLocalDateString()): string | null {
  if (preset === 'today') {
    return today;
  }
  if (preset === 'yesterday') {
    return addDays(today, -1);
  }
  const parsed = parseDisplayDate(customText);
  if (parsed === null || parsed > today) {
    return null;
  }
  return parsed;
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

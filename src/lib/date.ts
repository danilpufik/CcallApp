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

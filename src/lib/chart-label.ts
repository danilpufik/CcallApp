// Compact, locale-neutral axis label for a chart bucket key:
// 'YYYY-MM-DD' (day / week-start) -> 'DD.MM', 'YYYY-MM' (month) -> 'MM.YYYY'.
// Anything unrecognised is returned unchanged.
export function formatChartLabel(key: string): string {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (day) {
    return `${day[3]}.${day[2]}`;
  }
  const month = /^(\d{4})-(\d{2})$/.exec(key);
  if (month) {
    return `${month[2]}.${month[1]}`;
  }
  return key;
}

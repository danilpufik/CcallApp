/**
 * Thousands-separated display formatting (e.g. 1240 -> "1,240" in 'en').
 * `Intl.NumberFormat` throws for a handful of malformed BCP-47 tags — falls
 * back to the plain `String(value)` rather than crashing the screen.
 */
export function formatNumber(value: number, language: string): string {
  try {
    return new Intl.NumberFormat(language, { maximumFractionDigits: 0 }).format(value);
  } catch {
    return String(value);
  }
}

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

/** Fixed-fraction-digit display (e.g. 1.6 -> "1.6" in 'en') — falls back to
 * `value.toFixed(fractionDigits)` for a malformed language tag. */
export function formatDecimal(value: number, language: string, fractionDigits = 1): string {
  try {
    return new Intl.NumberFormat(language, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value);
  } catch {
    return value.toFixed(fractionDigits);
  }
}

// `Intl.NumberFormat`'s own negative sign is a plain hyphen-minus (U+002D),
// not the typographic minus (U+2212) a "change" figure should use — swapped
// in below rather than relying on any locale to produce it on its own.
const TRUE_MINUS = '−';

/** Same as formatDecimal, but always shows an explicit +/− sign — except
 * for (positive or negative) zero, which gets no sign at all. */
export function formatSignedDecimal(value: number, language: string, fractionDigits = 1): string {
  try {
    const formatted = new Intl.NumberFormat(language, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
      signDisplay: 'exceptZero',
    }).format(value);
    return formatted.startsWith('-') ? `${TRUE_MINUS}${formatted.slice(1)}` : formatted;
  } catch {
    const fixed = value.toFixed(fractionDigits);
    if (value > 0) {
      return `+${fixed}`;
    }
    if (value < 0) {
      return `${TRUE_MINUS}${fixed.slice(1)}`;
    }
    return fixed;
  }
}

/** Up to `maxFractionDigits` fraction digits, none for whole numbers (1 ->
 * "1", 1.5 -> "1.5" in 'en', "1,5" in 'uk') — for stepper values like
 * portions (default: up to 1 digit) and compact unit conversions like
 * ml -> L (up to 2 digits). */
export function formatCompactDecimal(value: number, language: string, maxFractionDigits = 1): string {
  try {
    return new Intl.NumberFormat(language, { minimumFractionDigits: 0, maximumFractionDigits: maxFractionDigits }).format(value);
  } catch {
    return String(value);
  }
}

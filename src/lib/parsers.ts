export function parseWeightKg(text: string): number | null {
  const normalized = text.replace(',', '.');
  if (!/^\d+(\.\d)?$/.test(normalized)) {
    return null;
  }
  const value = parseFloat(normalized);
  return value > 0 ? value : null;
}

export function parseNonNegativeInt(text: string): number | null {
  if (!/^\d+$/.test(text)) {
    return null;
  }
  return parseInt(text, 10);
}

export function asString(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function parseParamNumber(value: string | string[] | undefined): number | null {
  const raw = asString(value);
  if (raw === undefined || raw.trim() === '') {
    // Number('') is 0 and Number(' ') is 0 — an empty param means "absent", not zero.
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

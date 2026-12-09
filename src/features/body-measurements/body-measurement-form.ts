import { cmToInches, inchesToCm, type UnitsPreference } from '@/lib/units';

export type MeasurementParseResult = { ok: true; value: number | null } | { ok: false };

/**
 * Parses one measurement field's text, already in the user's display unit
 * (cm for metric, inches for imperial) — the returned value is ALWAYS in
 * centimeters, matching how `body_measurements` stores it regardless of
 * `units_preference`. Empty text is valid ("not measured this time" — the
 * table only requires at least one of the three fields to be non-null, see
 * hasAnyMeasurement below). The upper bound (300cm) mirrors the migration's
 * `check (… < 300)` exactly, so a value accepted here never fails on save.
 */
export function parseMeasurement(text: string, unitsPreference: UnitsPreference): MeasurementParseResult {
  if (text.trim() === '') {
    return { ok: true, value: null };
  }
  const normalized = text.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return { ok: false };
  }
  const value = parseFloat(normalized);
  if (value <= 0) {
    return { ok: false };
  }
  const cm = unitsPreference === 'imperial' ? inchesToCm(value) : value;
  if (cm >= 300) {
    return { ok: false };
  }
  return { ok: true, value: cm };
}

/** The inverse of parseMeasurement's unit conversion — for seeding a field's
 * text from a stored (always-cm) value. */
export function formatMeasurementText(cm: number, unitsPreference: UnitsPreference): string {
  return (unitsPreference === 'imperial' ? cmToInches(cm) : cm).toFixed(1);
}

/** Mirrors the migration's table-level check — client-side, so an
 * all-empty form is caught before it ever reaches a failed insert/update. */
export function hasAnyMeasurement(waistCm: number | null, hipsCm: number | null, chestCm: number | null): boolean {
  return waistCm !== null || hipsCm !== null || chestCm !== null;
}

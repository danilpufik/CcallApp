import type { BodyMeasurement } from '@/features/body-measurements/use-body-measurements';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';
import type { WeightLog } from '@/features/weight-log/use-weight-logs';

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number;
}

/** Guards a single cell against CSV/spreadsheet formula injection — Excel
 * and Sheets treat a cell starting with `=`, `+`, `-`, `@` (or a leading tab/CR) as a formula
 * when the file is opened, so a stray `=HYPERLINK(...)` in a product name
 * could execute. Prefixing with `'` forces it back to plain text; applied
 * before the normal quote/comma/newline escaping below. */
function guardFormulaInjection(raw: string): string {
  return /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
}

function escapeCsvCell(raw: string): string {
  const guarded = guardFormulaInjection(raw);
  const needsQuotes = /[",\r\n]/.test(guarded);
  return needsQuotes ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

/** `rows`/`columns` → a CSV string with a UTF-8 BOM (so Excel opens Cyrillic
 * text as UTF-8 instead of guessing a legacy codepage), CRLF line endings,
 * and `,` as the separator. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const headerLine = columns.map((column) => escapeCsvCell(column.header)).join(',');
  const lines = rows.map((row) => columns.map((column) => escapeCsvCell(String(column.value(row)))).join(','));
  return '﻿' + [headerLine, ...lines].map((line) => line + '\r\n').join('');
}

export interface FoodLogCsvRow {
  date: string;
  meal: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** English, machine-readable headers — menu labels are localized, these
 * are not (a CSV meant to be re-imported/parsed shouldn't change shape
 * depending on the app's language). */
export const FOOD_LOG_CSV_COLUMNS: CsvColumn<FoodLogCsvRow>[] = [
  { header: 'date', value: (row) => row.date },
  { header: 'meal', value: (row) => row.meal },
  { header: 'name', value: (row) => row.name },
  { header: 'calories', value: (row) => row.calories },
  { header: 'protein', value: (row) => row.protein },
  { header: 'carbs', value: (row) => row.carbs },
  { header: 'fat', value: (row) => row.fat },
];

export function foodLogsToRows(logs: FoodLog[]): FoodLogCsvRow[] {
  return logs.map((log) => ({
    date: log.date,
    meal: log.meal_type,
    name: log.name,
    calories: log.calories,
    protein: log.protein_g,
    carbs: log.carbs_g,
    fat: log.fat_g,
  }));
}

export interface WeightLogCsvRow {
  date: string;
  weight_kg: number;
}

// Always kg, regardless of the user's display-units preference — the
// header says so explicitly rather than silently converting.
export const WEIGHT_LOG_CSV_COLUMNS: CsvColumn<WeightLogCsvRow>[] = [
  { header: 'date', value: (row) => row.date },
  { header: 'weight_kg', value: (row) => row.weight_kg },
];

export function weightLogsToRows(logs: WeightLog[]): WeightLogCsvRow[] {
  return logs.map((log) => ({ date: log.date, weight_kg: log.weight_kg }));
}

export interface BodyMeasurementCsvRow {
  date: string;
  waist_cm: number | null;
  hips_cm: number | null;
  chest_cm: number | null;
}

// Always cm, regardless of the user's display-units preference — same
// convention as WEIGHT_LOG_CSV_COLUMNS's always-kg header.
export const BODY_MEASUREMENT_CSV_COLUMNS: CsvColumn<BodyMeasurementCsvRow>[] = [
  { header: 'date', value: (row) => row.date },
  { header: 'waist_cm', value: (row) => row.waist_cm ?? '' },
  { header: 'hips_cm', value: (row) => row.hips_cm ?? '' },
  { header: 'chest_cm', value: (row) => row.chest_cm ?? '' },
];

export function bodyMeasurementsToRows(logs: BodyMeasurement[]): BodyMeasurementCsvRow[] {
  return logs.map((log) => ({ date: log.date, waist_cm: log.waist_cm, hips_cm: log.hips_cm, chest_cm: log.chest_cm }));
}

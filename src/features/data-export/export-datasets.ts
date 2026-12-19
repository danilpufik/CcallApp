// Pure column/row-mapping definitions only — one entry per exportable CSV
// dataset. Columns are English, stable (never translated) headers, since a
// CSV meant to be re-opened/re-parsed shouldn't change shape with the
// app's language. Only real, existing DB columns are mapped here (see the
// migrations under `supabase/migrations/`) — `user_id` and other internal
// fields are never included.
import type { CsvColumn } from './csv';

export type DataExportDatasetId = 'foodLogs' | 'weightLogs' | 'waterLogs' | 'bodyMeasurements' | 'workoutLogs';

export interface FoodLogCsvRow {
  date: string;
  meal_type: string;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export const FOOD_LOG_CSV_COLUMNS: CsvColumn<FoodLogCsvRow>[] = [
  { header: 'date', value: (row) => row.date },
  { header: 'meal_type', value: (row) => row.meal_type },
  { header: 'name', value: (row) => row.name },
  { header: 'calories', value: (row) => row.calories },
  { header: 'protein_g', value: (row) => row.protein_g },
  { header: 'carbs_g', value: (row) => row.carbs_g },
  { header: 'fat_g', value: (row) => row.fat_g },
];

export function foodLogToCsvRow(log: { date: string; meal_type: string; name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number }): FoodLogCsvRow {
  return {
    date: log.date,
    meal_type: log.meal_type,
    name: log.name,
    calories: log.calories,
    protein_g: log.protein_g,
    carbs_g: log.carbs_g,
    fat_g: log.fat_g,
  };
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

export function weightLogToCsvRow(log: { date: string; weight_kg: number }): WeightLogCsvRow {
  return { date: log.date, weight_kg: log.weight_kg };
}

export interface WaterLogCsvRow {
  date: string;
  amount_ml: number;
}

export const WATER_LOG_CSV_COLUMNS: CsvColumn<WaterLogCsvRow>[] = [
  { header: 'date', value: (row) => row.date },
  { header: 'amount_ml', value: (row) => row.amount_ml },
];

export function waterLogToCsvRow(log: { date: string; amount_ml: number }): WaterLogCsvRow {
  return { date: log.date, amount_ml: log.amount_ml };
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
  { header: 'waist_cm', value: (row) => row.waist_cm },
  { header: 'hips_cm', value: (row) => row.hips_cm },
  { header: 'chest_cm', value: (row) => row.chest_cm },
];

export function bodyMeasurementToCsvRow(log: { date: string; waist_cm: number | null; hips_cm: number | null; chest_cm: number | null }): BodyMeasurementCsvRow {
  return { date: log.date, waist_cm: log.waist_cm, hips_cm: log.hips_cm, chest_cm: log.chest_cm };
}

export interface WorkoutLogCsvRow {
  date: string;
  activity_key: string;
  duration_min: number;
  calories_burned: number;
  weight_kg_used: number | null;
}

export const WORKOUT_LOG_CSV_COLUMNS: CsvColumn<WorkoutLogCsvRow>[] = [
  { header: 'date', value: (row) => row.date },
  { header: 'activity_key', value: (row) => row.activity_key },
  { header: 'duration_min', value: (row) => row.duration_min },
  { header: 'calories_burned', value: (row) => row.calories_burned },
  { header: 'weight_kg_used', value: (row) => row.weight_kg_used },
];

export function workoutLogToCsvRow(log: {
  date: string;
  activity_key: string;
  duration_min: number;
  calories_burned: number;
  weight_kg_used: number | null;
}): WorkoutLogCsvRow {
  return {
    date: log.date,
    activity_key: log.activity_key,
    duration_min: log.duration_min,
    calories_burned: log.calories_burned,
    weight_kg_used: log.weight_kg_used,
  };
}

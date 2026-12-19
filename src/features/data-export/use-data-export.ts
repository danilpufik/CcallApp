import Constants from 'expo-constants';
import { useState } from 'react';

import { useAuth } from '@/features/auth/auth-context';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { useIsOnline } from '@/lib/network';
import { supabase } from '@/lib/supabase';

import { toCsv, withUtf8Bom } from './csv';
import { deliverFile } from './deliver-file';
import { dateRangeForPreset, exportFileName, filterByDateRange, type DateRangePreset } from './export-file';
import {
  BODY_MEASUREMENT_CSV_COLUMNS,
  bodyMeasurementToCsvRow,
  FOOD_LOG_CSV_COLUMNS,
  foodLogToCsvRow,
  WATER_LOG_CSV_COLUMNS,
  waterLogToCsvRow,
  WEIGHT_LOG_CSV_COLUMNS,
  weightLogToCsvRow,
  WORKOUT_LOG_CSV_COLUMNS,
  workoutLogToCsvRow,
  type DataExportDatasetId,
} from './export-datasets';
import { buildBackup, serializeBackup, type MeraBackup } from './backup';

// Supabase/PostgREST returns at most 1000 rows per request by default — a
// plain `select('*')` would SILENTLY truncate a long history, so every
// fetch below pages through `.range()` until a short page comes back.
// `MAX_ROWS` is a sanity ceiling (nobody has this many rows) so a runaway
// loop can never hang the app.
const PAGE_SIZE = 1000;
const MAX_ROWS = 100_000;

type Row = Record<string, unknown>;

async function fetchAllRows(table: string, userId: string, orderColumns: string[]): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; rows.length < MAX_ROWS; from += PAGE_SIZE) {
    let query = supabase.from(table).select('*').eq('user_id', userId);
    for (const column of orderColumns) {
      query = query.order(column, { ascending: true });
    }
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      break;
    }
  }
  return rows;
}

// Table name + stable sort order for every dataset this screen can export
// (CSV datasets first, then backup-only collections below).
const DATASET_TABLES: Record<DataExportDatasetId, { table: string; fileBase: string; orderColumns: string[] }> = {
  foodLogs: { table: 'food_logs', fileBase: 'food-logs', orderColumns: ['date', 'created_at', 'id'] },
  weightLogs: { table: 'weight_logs', fileBase: 'weight-logs', orderColumns: ['date'] },
  waterLogs: { table: 'water_logs', fileBase: 'water-logs', orderColumns: ['date', 'created_at'] },
  bodyMeasurements: { table: 'body_measurements', fileBase: 'body-measurements', orderColumns: ['date'] },
  workoutLogs: { table: 'workout_logs', fileBase: 'workout-logs', orderColumns: ['date', 'created_at'] },
};

const BACKUP_ONLY_TABLES: { key: string; table: string; orderColumns: string[] }[] = [
  { key: 'savedFoods', table: 'saved_foods', orderColumns: ['created_at', 'id'] },
  { key: 'recipes', table: 'recipes', orderColumns: ['created_at', 'id'] },
  { key: 'mealTemplates', table: 'meal_templates', orderColumns: ['created_at', 'id'] },
  { key: 'mealPlanEntries', table: 'meal_plan_entries', orderColumns: ['date', 'created_at'] },
];

// Each case maps the raw DB rows (shape unknown to the type system — the
// untyped `supabase.from(table)` builder returns `any`) through that
// dataset's own typed row-mapper and column set, so `toCsv` itself always
// sees a matched, fully-typed `(columns, rows)` pair.
function buildCsvText(datasetId: DataExportDatasetId, rows: Row[]): string {
  switch (datasetId) {
    case 'foodLogs':
      return toCsv(FOOD_LOG_CSV_COLUMNS, rows.map((row) => foodLogToCsvRow(row as never)));
    case 'weightLogs':
      return toCsv(WEIGHT_LOG_CSV_COLUMNS, rows.map((row) => weightLogToCsvRow(row as never)));
    case 'waterLogs':
      return toCsv(WATER_LOG_CSV_COLUMNS, rows.map((row) => waterLogToCsvRow(row as never)));
    case 'bodyMeasurements':
      return toCsv(BODY_MEASUREMENT_CSV_COLUMNS, rows.map((row) => bodyMeasurementToCsvRow(row as never)));
    case 'workoutLogs':
      return toCsv(WORKOUT_LOG_CSV_COLUMNS, rows.map((row) => workoutLogToCsvRow(row as never)));
  }
}

type ExportKind = DataExportDatasetId | 'backup';

export function useDataExport() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const isOnline = useIsOnline();
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [emptyDataset, setEmptyDataset] = useState<DataExportDatasetId | null>(null);

  function guardCanExport(): boolean {
    if (!userId) {
      setError(new AppError('errors.userNotFound'));
      return false;
    }
    if (!isOnline) {
      setError(new AppError('offline.exportRequiresInternet'));
      return false;
    }
    return true;
  }

  /** Returns the outcome directly rather than making the caller re-read
   * this hook's own state right after `await`ing it — the state update
   * from inside this same call isn't guaranteed to have been reflected in
   * the caller's render yet (same convention as `useAddMealTemplate`'s
   * `addTemplate`). */
  async function exportCsv(datasetId: DataExportDatasetId, range: DateRangePreset): Promise<'ok' | 'empty' | 'error'> {
    if (exporting) {
      return 'error';
    }
    setError(null);
    setEmptyDataset(null);
    if (!guardCanExport()) {
      return 'error';
    }
    setExporting(datasetId);
    try {
      const spec = DATASET_TABLES[datasetId];
      // Every CSV dataset's table has a `date` column (see the migrations)
      // — the cast only tells the type system what's already true at
      // runtime, it doesn't change what's fetched.
      const allRows = (await fetchAllRows(spec.table, userId!, spec.orderColumns)) as (Row & { date: string })[];
      const today = getLocalDateString();
      const { from, to } = dateRangeForPreset(range, today);
      const rangedRows = filterByDateRange(allRows, from, to);
      if (rangedRows.length === 0) {
        setEmptyDataset(datasetId);
        return 'empty';
      }
      const csv = withUtf8Bom(buildCsvText(datasetId, rangedRows));
      await deliverFile(exportFileName(spec.fileBase, today, 'csv'), csv, 'text/csv');
      return 'ok';
    } catch {
      // Not logged: a Supabase query/response error can carry this user's
      // own food/weight/etc. data in its payload.
      setError(new AppError('common.genericError'));
      return 'error';
    } finally {
      setExporting(null);
    }
  }

  async function exportBackup(): Promise<'ok' | 'error'> {
    if (exporting) {
      return 'error';
    }
    setError(null);
    setEmptyDataset(null);
    if (!guardCanExport()) {
      return 'error';
    }
    setExporting('backup');
    try {
      const [profileResult, ...datasetResults] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId!).maybeSingle(),
        ...Object.values(DATASET_TABLES).map((spec) => fetchAllRows(spec.table, userId!, spec.orderColumns)),
        ...BACKUP_ONLY_TABLES.map((spec) => fetchAllRows(spec.table, userId!, spec.orderColumns)),
      ]);
      if (profileResult && 'error' in profileResult && profileResult.error) {
        throw profileResult.error;
      }

      const datasetIds = [...Object.keys(DATASET_TABLES), ...BACKUP_ONLY_TABLES.map((spec) => spec.key)];
      const datasets: Record<string, Row[]> = {};
      datasetIds.forEach((id, index) => {
        datasets[id] = datasetResults[index] as Row[];
      });

      const backup: MeraBackup = buildBackup({
        profile: (profileResult as { data: Row | null }).data,
        datasets,
        exportedAt: new Date().toISOString(),
        appVersion: Constants.expoConfig?.version ?? 'unknown',
      });
      const today = getLocalDateString();
      await deliverFile(exportFileName('backup', today, 'json'), serializeBackup(backup), 'application/json');
      return 'ok';
    } catch {
      setError(new AppError('common.genericError'));
      return 'error';
    } finally {
      setExporting(null);
    }
  }

  return {
    exporting,
    error,
    emptyDataset,
    isOnline,
    exportCsv,
    exportBackup,
  };
}

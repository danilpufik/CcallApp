import { useState } from 'react';

import type { BodyMeasurement } from '@/features/body-measurements/use-body-measurements';
import { useAuth } from '@/features/auth/auth-context';
import {
  BODY_MEASUREMENT_CSV_COLUMNS,
  bodyMeasurementsToRows,
  FOOD_LOG_CSV_COLUMNS,
  foodLogsToRows,
  toCsv,
  WEIGHT_LOG_CSV_COLUMNS,
  weightLogsToRows,
} from '@/features/export/csv';
import { deliverCsv } from '@/features/export/deliver-csv';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';
import type { WeightLog } from '@/features/weight-log/use-weight-logs';
import { AppError } from '@/lib/app-error';
import { useIsOnline } from '@/lib/network';
import { supabase } from '@/lib/supabase';

type ExportKind = 'food' | 'weight' | 'measurements';

// Supabase/PostgREST returns at most 1000 rows per request by default — a
// plain `select('*')` would SILENTLY truncate a long history, so every
// export pages through `.range()` until a short page comes back.
const PAGE_SIZE = 1000;

async function fetchAllFoodLogs(userId: string): Promise<FoodLog[]> {
  const rows: FoodLog[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('food_logs')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }) // unique tie-breaker: stable pages
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      return rows;
    }
  }
}

async function fetchAllWeightLogs(userId: string): Promise<WeightLog[]> {
  const rows: WeightLog[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('weight_logs')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: true }) // one row per (user, date) — already unique
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      return rows;
    }
  }
}

async function fetchAllBodyMeasurements(userId: string): Promise<BodyMeasurement[]> {
  const rows: BodyMeasurement[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('body_measurements')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: true }) // one row per (user, date) — already unique
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      return rows;
    }
  }
}

/**
 * Exports everything (no date range in this version) straight from a
 * one-shot Supabase query — not the already-cached per-day/per-window
 * TanStack queries elsewhere, which never hold the user's *entire* history
 * at once.
 */
export function useCsvExport() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const isOnline = useIsOnline();
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  async function runExport(kind: ExportKind) {
    if (!userId) {
      setError(new AppError('errors.userNotFound'));
      return;
    }
    if (!isOnline) {
      setError(new AppError('offline.exportRequiresInternet'));
      return;
    }
    setError(null);
    setExporting(kind);
    try {
      if (kind === 'food') {
        const logs = await fetchAllFoodLogs(userId);
        const csv = toCsv(foodLogsToRows(logs), FOOD_LOG_CSV_COLUMNS);
        await deliverCsv('food-logs.csv', csv);
      } else if (kind === 'weight') {
        const logs = await fetchAllWeightLogs(userId);
        const csv = toCsv(weightLogsToRows(logs), WEIGHT_LOG_CSV_COLUMNS);
        await deliverCsv('weight-logs.csv', csv);
      } else {
        const logs = await fetchAllBodyMeasurements(userId);
        const csv = toCsv(bodyMeasurementsToRows(logs), BODY_MEASUREMENT_CSV_COLUMNS);
        await deliverCsv('body-measurements.csv', csv);
      }
      // Not logged: a Supabase query/response error can carry this user's
      // own food/weight data in its payload.
    } catch {
      setError(new AppError('common.genericError'));
    } finally {
      setExporting(null);
    }
  }

  return {
    exportingFood: exporting === 'food',
    exportingWeight: exporting === 'weight',
    exportingMeasurements: exporting === 'measurements',
    error,
    exportFoodLogs: () => runExport('food'),
    exportWeightLogs: () => runExport('weight'),
    exportMeasurements: () => runExport('measurements'),
  };
}

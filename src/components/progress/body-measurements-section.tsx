import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { NumberField } from '@/components/form/number-field';
import { DatePresetPicker } from '@/components/progress/date-preset-picker';
import { WeightChart } from '@/components/progress/weight-chart';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Chip, DashedNote, ListRow, Skeleton, useConfirmDialog, useUndoToast } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import {
  formatMeasurementText,
  hasAnyMeasurement,
  parseMeasurement,
} from '@/features/body-measurements/body-measurement-form';
import { useBodyMeasurements, type BodyMeasurement } from '@/features/body-measurements/use-body-measurements';
import { bucketSeries } from '@/features/food-log/bucket-series';
import { formatChartLabel } from '@/lib/chart-label';
import { formatDisplayDate, getLocalDateString, resolveWeightLogDate, type WeightLogDatePreset } from '@/lib/date';
import { haptic } from '@/lib/haptics';
import { cmToInches, type UnitsPreference } from '@/lib/units';

type MeasurementKey = 'waist' | 'hips' | 'chest';
type MeasurementField = 'waist_cm' | 'hips_cm' | 'chest_cm';

type BodyMeasurementsSectionProps = {
  periodDays: number;
  unitsPreference: UnitsPreference;
  language: string;
};

export function BodyMeasurementsSection({ periodDays, unitsPreference, language }: BodyMeasurementsSectionProps) {
  const { t } = useTranslation();
  const { confirm } = useConfirmDialog();
  const { showUndo } = useUndoToast();
  const {
    data: measurements,
    isLoading,
    error,
    fetchStatus,
    upsertBodyMeasurement,
    deleteBodyMeasurement,
  } = useBodyMeasurements(periodDays);

  const isImperial = unitsPreference === 'imperial';
  const unit = isImperial ? 'in' : t('common.cm');
  const toDisplay = (cm: number) => (isImperial ? cmToInches(cm) : cm);

  const today = getLocalDateString();
  const [datePreset, setDatePreset] = useState<WeightLogDatePreset>('today');
  const [customDateText, setCustomDateText] = useState('');
  const selectedDate = resolveWeightLogDate(datePreset, customDateText, today);
  const selectedEntry = selectedDate !== null ? measurements?.find((entry) => entry.date === selectedDate) ?? null : null;

  const [waistText, setWaistText] = useState('');
  const [hipsText, setHipsText] = useState('');
  const [chestText, setChestText] = useState('');
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  const [metric, setMetric] = useState<MeasurementKey>('waist');

  // Keyed by the entry's own values (not just the date) so the form also
  // re-seeds — clearing back to empty — when the selected date's entry is
  // deleted out from under it, not only when the user picks a different date.
  const syncKey =
    selectedDate === null
      ? null
      : `${selectedDate}:${selectedEntry?.waist_cm ?? ''}:${selectedEntry?.hips_cm ?? ''}:${selectedEntry?.chest_cm ?? ''}`;

  // Same "adjust state during render, once" pattern as explore.tsx's weight
  // tab — seeds the three fields from the server whenever the selected
  // date's entry changes, without an Effect.
  if (!isLoading && syncKey !== null && syncKey !== syncedKey) {
    setSyncedKey(syncKey);
    setWaistText(selectedEntry?.waist_cm != null ? formatMeasurementText(selectedEntry.waist_cm, unitsPreference) : '');
    setHipsText(selectedEntry?.hips_cm != null ? formatMeasurementText(selectedEntry.hips_cm, unitsPreference) : '');
    setChestText(selectedEntry?.chest_cm != null ? formatMeasurementText(selectedEntry.chest_cm, unitsPreference) : '');
  }

  const waistParsed = parseMeasurement(waistText, unitsPreference);
  const hipsParsed = parseMeasurement(hipsText, unitsPreference);
  const chestParsed = parseMeasurement(chestText, unitsPreference);
  const allFieldsValid = waistParsed.ok && hipsParsed.ok && chestParsed.ok;
  const waistCm = waistParsed.ok ? waistParsed.value : null;
  const hipsCm = hipsParsed.ok ? hipsParsed.value : null;
  const chestCm = chestParsed.ok ? chestParsed.value : null;
  const hasAny = hasAnyMeasurement(waistCm, hipsCm, chestCm);
  const isValid = allFieldsValid && selectedDate !== null && hasAny;

  function handleSave() {
    if (!isValid || selectedDate === null) {
      return;
    }
    haptic.success();
    upsertBodyMeasurement.mutate({ waistCm, hipsCm, chestCm }, selectedDate);
  }

  function handleDelete(entry: BodyMeasurement) {
    confirm({
      title: t('confirm.deleteTitle', { name: formatDisplayDate(entry.date, t) }),
      // Not confirm.deleteMessage ("This action cannot be undone") — this
      // deletion IS undoable, via the undo toast shown right after.
      message: t('progress.measurementsDeleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        deleteBodyMeasurement.mutate(entry.id);
        showUndo({
          message: t('common.deletedMessage'),
          onUndo: () =>
            upsertBodyMeasurement.mutate({ waistCm: entry.waist_cm, hipsCm: entry.hips_cm, chestCm: entry.chest_cm }, entry.date),
        });
      },
    });
  }

  const isUnavailable = !!error;
  const isPausedWithoutData = fetchStatus === 'paused' && measurements === undefined;

  if (isLoading) {
    return (
      <>
        <Skeleton height={32} />
        <Skeleton height={180} />
        <Skeleton height={220} />
      </>
    );
  }

  if (isUnavailable) {
    return (
      <ThemedText type="small" themeColor="danger" style={styles.statusText}>
        {t('progress.measurementsUnavailable')}
      </ThemedText>
    );
  }

  if (isPausedWithoutData) {
    return <DashedNote label={t('offline.noCachedData')} />;
  }

  const METRIC_OPTIONS: { value: MeasurementKey; label: string; field: MeasurementField }[] = [
    { value: 'waist', label: t('progress.waistLabel'), field: 'waist_cm' },
    { value: 'hips', label: t('progress.hipsLabel'), field: 'hips_cm' },
    { value: 'chest', label: t('progress.chestLabel'), field: 'chest_cm' },
  ];
  const activeOption = METRIC_OPTIONS.find((option) => option.value === metric)!;

  const measurementBuckets = bucketSeries(
    (measurements ?? [])
      .filter((entry) => entry[activeOption.field] !== null)
      .map((entry) => ({ date: entry.date, value: entry[activeOption.field] as number })),
    periodDays
  );
  const chartEntries = measurementBuckets.map((bucket) => ({ date: bucket.key, value: toDisplay(bucket.value) }));
  const chartLabel =
    chartEntries.length >= 2
      ? t('progress.measurementsChartLabel', {
          metric: activeOption.label,
          from: formatChartLabel(chartEntries[0].date),
          to: formatChartLabel(chartEntries[chartEntries.length - 1].date),
          unit,
        })
      : '';

  const listEntries = [...(measurements ?? [])].sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));

  return (
    <>
      <View style={styles.chipRow}>
        {METRIC_OPTIONS.map((option) => (
          <Chip key={option.value} label={option.label} selected={option.value === metric} onPress={() => setMetric(option.value)} />
        ))}
      </View>

      <Card style={styles.chartCard}>
        <WeightChart
          entries={chartEntries}
          unit={unit}
          language={language}
          accessibilityLabel={chartLabel}
          emptyLabel={t('progress.noBodyMeasurements')}
          needMoreLabel={t('progress.needMoreBodyMeasurements')}
        />
      </Card>

      <Card padded="large" style={styles.card}>
        <ThemedText type="caption" themeColor="textSecondary">
          {datePreset === 'today'
            ? t('progress.measurementsToday')
            : t('progress.measurementsForDate', { date: formatDisplayDate(selectedDate ?? today, t) })}
        </ThemedText>
        <DatePresetPicker
          preset={datePreset}
          onPresetChange={setDatePreset}
          customDateText={customDateText}
          onCustomDateChange={setCustomDateText}
          selectedDate={selectedDate}
        />
        <NumberField
          label={t('progress.waistLabel')}
          value={waistText}
          onChangeText={setWaistText}
          suffix={unit}
          keyboardType="decimal-pad"
          error={!waistParsed.ok ? t('progress.invalidMeasurement') : undefined}
        />
        <NumberField
          label={t('progress.hipsLabel')}
          value={hipsText}
          onChangeText={setHipsText}
          suffix={unit}
          keyboardType="decimal-pad"
          error={!hipsParsed.ok ? t('progress.invalidMeasurement') : undefined}
        />
        <NumberField
          label={t('progress.chestLabel')}
          value={chestText}
          onChangeText={setChestText}
          suffix={unit}
          keyboardType="decimal-pad"
          error={!chestParsed.ok ? t('progress.invalidMeasurement') : undefined}
        />
        {allFieldsValid && !hasAny ? (
          <ThemedText type="small" themeColor="danger">
            {t('progress.measurementsRequired')}
          </ThemedText>
        ) : null}
        <Button variant="primary" fullWidth disabled={!isValid} loading={upsertBodyMeasurement.isPending} onPress={handleSave}>
          {t('common.save')}
        </Button>
        {upsertBodyMeasurement.error ? (
          <ThemedText type="small" themeColor="danger">
            {t('progress.measurementsSaveError')}
          </ThemedText>
        ) : null}
      </Card>

      {listEntries.length > 0 ? (
        <Card padded={false}>
          {listEntries.map((entry, index) => {
            const parts = [
              entry.waist_cm != null ? `${t('progress.waistLabel')}: ${formatMeasurementText(entry.waist_cm, unitsPreference)} ${unit}` : null,
              entry.hips_cm != null ? `${t('progress.hipsLabel')}: ${formatMeasurementText(entry.hips_cm, unitsPreference)} ${unit}` : null,
              entry.chest_cm != null ? `${t('progress.chestLabel')}: ${formatMeasurementText(entry.chest_cm, unitsPreference)} ${unit}` : null,
            ].filter((part): part is string => part !== null);
            return (
              <ListRow
                key={entry.id}
                title={formatDisplayDate(entry.date, t)}
                subtitle={parts.join(' · ')}
                divider={index < listEntries.length - 1}
                style={styles.listRow}
                action={
                  <Pressable
                    onPress={() => handleDelete(entry)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.delete')}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('common.delete')}
                    </ThemedText>
                  </Pressable>
                }
              />
            );
          })}
        </Card>
      ) : (
        <DashedNote label={t('progress.noBodyMeasurementsList')} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  chartCard: {
    gap: Spacing.two,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  listRow: {
    paddingHorizontal: Layout.cardPadding,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
});

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, Chip, DashedNote, ScreenFadeIn, ScreenGlow, ScreenHeader, SectionHeader, SelectRow } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Layout, Spacing } from '@/constants/theme';
import type { DataExportDatasetId } from '@/features/data-export/export-datasets';
import type { DateRangePreset } from '@/features/data-export/export-file';
import { useDataExport } from '@/features/data-export/use-data-export';
import { goBackOr } from '@/lib/navigation';

const DATASET_IDS: DataExportDatasetId[] = ['foodLogs', 'weightLogs', 'waterLogs', 'bodyMeasurements', 'workoutLogs'];

const DATASET_I18N: Record<DataExportDatasetId, { labelKey: string; descriptionKey: string }> = {
  foodLogs: { labelKey: 'dataExport.datasetLabelFoodLogs', descriptionKey: 'dataExport.datasetDescriptionFoodLogs' },
  weightLogs: { labelKey: 'dataExport.datasetLabelWeightLogs', descriptionKey: 'dataExport.datasetDescriptionWeightLogs' },
  waterLogs: { labelKey: 'dataExport.datasetLabelWaterLogs', descriptionKey: 'dataExport.datasetDescriptionWaterLogs' },
  bodyMeasurements: { labelKey: 'dataExport.datasetLabelBodyMeasurements', descriptionKey: 'dataExport.datasetDescriptionBodyMeasurements' },
  workoutLogs: { labelKey: 'dataExport.datasetLabelWorkoutLogs', descriptionKey: 'dataExport.datasetDescriptionWorkoutLogs' },
};

const RANGE_PRESETS: { value: DateRangePreset; labelKey: string }[] = [
  { value: 'all', labelKey: 'dataExport.rangeAll' },
  { value: 'last30', labelKey: 'dataExport.range30' },
  { value: 'last90', labelKey: 'dataExport.range90' },
  { value: 'last365', labelKey: 'dataExport.range365' },
];

export default function ExportDataScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { exporting, error, emptyDataset, isOnline, exportCsv, exportBackup } = useDataExport();
  const [datasetId, setDatasetId] = useState<DataExportDatasetId>('foodLogs');
  const [range, setRange] = useState<DateRangePreset>('all');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const datasetOptions = DATASET_IDS.map((id) => ({
    value: id,
    label: t(DATASET_I18N[id].labelKey),
    description: t(DATASET_I18N[id].descriptionKey),
  }));

  async function handleExportCsv() {
    setSuccessMessage(null);
    const result = await exportCsv(datasetId, range);
    if (result === 'ok') {
      setSuccessMessage(t('dataExport.csvSuccessMessage'));
    }
  }

  async function handleExportBackup() {
    setSuccessMessage(null);
    const result = await exportBackup();
    if (result === 'ok') {
      setSuccessMessage(t('dataExport.backupSuccessMessage'));
    }
  }

  const disabled = exporting !== null || !isOnline;

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
      <ScreenFadeIn>
      <CenteredColumn>
        <ScreenHeader title={t('dataExport.title')} onBack={() => goBackOr(router)} />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.section}>
            <SectionHeader title={t('dataExport.csvSectionTitle')} />
            <View>
              {datasetOptions.map((option, index) => (
                <SelectRow
                  key={option.value}
                  title={option.label}
                  subtitle={option.description}
                  selected={option.value === datasetId}
                  onPress={() => setDatasetId(option.value)}
                  divider={index < datasetOptions.length - 1}
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <ThemedText type="caption" themeColor="textSecondary" accessibilityRole="header">
              {t('dataExport.rangeSectionTitle')}
            </ThemedText>
            <View style={styles.rangeRow} accessibilityRole="radiogroup">
              {RANGE_PRESETS.map((preset) => (
                <Chip key={preset.value} label={t(preset.labelKey)} selected={range === preset.value} onPress={() => setRange(preset.value)} />
              ))}
            </View>
          </View>

          {emptyDataset === datasetId ? (
            <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
              {t('dataExport.emptyDatasetMessage')}
            </ThemedText>
          ) : null}

          <Button variant="primary" fullWidth disabled={disabled} loading={exporting === datasetId} onPress={handleExportCsv}>
            {t('dataExport.exportCsvButton')}
          </Button>

          <View style={styles.section}>
            <SectionHeader title={t('dataExport.backupSectionTitle')} />
            <View style={styles.backupCard}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('dataExport.backupExplanation')}
              </ThemedText>
              <Button variant="secondary" fullWidth disabled={disabled} loading={exporting === 'backup'} onPress={handleExportBackup}>
                {t('dataExport.backupButton')}
              </Button>
            </View>
          </View>

          <DashedNote label={t('dataExport.photosNote')} />

          {!isOnline ? (
            <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
              {t('offline.exportRequiresInternet')}
            </ThemedText>
          ) : null}

          {error ? (
            <Animated.View
              entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              accessibilityLiveRegion="polite"
              accessibilityRole={Platform.OS === 'web' ? 'alert' : undefined}>
              <ThemedText type="small" themeColor="danger">
                {t(error.i18nKey)}
              </ThemedText>
            </Animated.View>
          ) : null}

          {successMessage ? (
            <Animated.View
              entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              accessibilityLiveRegion="polite"
              accessibilityRole={Platform.OS === 'web' ? 'alert' : undefined}>
              <ThemedText type="small" themeColor="primary">
                {successMessage}
              </ThemedText>
            </Animated.View>
          ) : null}
        </ScrollView>
      </CenteredColumn>
      </ScreenFadeIn>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  section: {
    gap: Spacing.two,
  },
  rangeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  backupCard: {
    gap: Spacing.three,
  },
});

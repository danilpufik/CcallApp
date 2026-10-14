import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NumberField } from '@/components/form/number-field';
import { WeightChart } from '@/components/progress/weight-chart';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useProfile } from '@/features/profile/use-profile';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { calculateBmi, getBmiCategory } from '@/lib/bmi';
import { getLocalDateString } from '@/lib/date';
import { parseWeightKg } from '@/lib/parsers';
import { kgToLb, lbToKg } from '@/lib/units';

function formatWeight(kg: number, isImperial: boolean): string {
  return (isImperial ? kgToLb(kg) : kg).toFixed(1);
}

export default function ProgressScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();
  const {
    data: weightLogs,
    isLoading: logsLoading,
    error: logsError,
    fetchStatus: logsFetchStatus,
    addOrUpdateWeightLog,
  } = useWeightLogs();

  const isImperial = profileQuery.data?.units_preference === 'imperial';
  const today = getLocalDateString();
  const todayEntry = weightLogs?.find((log) => log.date === today) ?? null;
  const isLoading = profileQuery.isLoading || logsLoading;
  // Same "paused, first launch offline, nothing cached" case as today's screen.
  const isPausedWithoutData =
    (profileQuery.fetchStatus === 'paused' && profileQuery.data === undefined) ||
    (logsFetchStatus === 'paused' && weightLogs === undefined);

  const [weightText, setWeightText] = useState('');
  const [hasSyncedInitialWeight, setHasSyncedInitialWeight] = useState(false);

  // Seed the field from the server once BOTH profile and weight logs have
  // loaded, without an Effect: adjusting state during render is React's
  // documented pattern for this ("sync state to a value the first time it
  // becomes available"), and the `hasSyncedInitialWeight` guard makes it
  // fire exactly once. Gating on `isLoading` (not just `logsLoading`)
  // matters because `isImperial` comes from the profile query, which can
  // resolve after the weight-logs query — seeding earlier would format the
  // initial value in the wrong unit and never re-sync.
  if (!isLoading && !hasSyncedInitialWeight) {
    setHasSyncedInitialWeight(true);
    if (todayEntry) {
      setWeightText(formatWeight(todayEntry.weight_kg, isImperial));
    }
  }

  const parsedWeight = parseWeightKg(weightText);
  const isValid = parsedWeight !== null;

  function handleSave() {
    if (parsedWeight === null) {
      return;
    }
    const weightKg = isImperial ? lbToKg(parsedWeight) : parsedWeight;
    addOrUpdateWeightLog.mutate(weightKg);
  }

  const loadError = profileQuery.error ?? logsError;

  const chartEntries = (weightLogs ?? []).map((log) => ({ date: log.date, weightKg: log.weight_kg }));
  const latestEntry = weightLogs && weightLogs.length > 0 ? weightLogs[weightLogs.length - 1] : null;
  const currentWeightKg = latestEntry?.weight_kg ?? profileQuery.data?.weight_kg ?? null;
  const goalWeightKg = profileQuery.data?.goal_weight_kg ?? null;
  const remainingKg = currentWeightKg !== null && goalWeightKg !== null ? currentWeightKg - goalWeightKg : null;

  const heightCm = profileQuery.data?.height_cm ?? null;
  const bmi = currentWeightKg !== null && heightCm !== null ? calculateBmi(currentWeightKg, heightCm) : null;
  // Category is only meaningful with adult reference ranges; under-18 gets
  // the raw value without a category label (see lib/bmi.ts).
  const showBmiCategory = (profileQuery.data?.age ?? 0) >= 18;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="title" style={styles.title}>
            {t('progress.title')}
          </ThemedText>

          {isLoading ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('common.loading')}
            </ThemedText>
          ) : loadError ? (
            <ThemedText type="small" style={styles.error}>
              {t('common.loadError')}
            </ThemedText>
          ) : isPausedWithoutData ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('offline.noCachedData')}
            </ThemedText>
          ) : (
            <>
              <NumberField
                label={t('progress.weightToday')}
                value={weightText}
                onChangeText={setWeightText}
                placeholder={isImperial ? '154.0' : '70.0'}
                suffix={isImperial ? 'lb' : t('common.kg')}
                keyboardType="decimal-pad"
              />

              <Pressable
                onPress={handleSave}
                disabled={!isValid || addOrUpdateWeightLog.isPending}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView
                  type={isValid ? 'backgroundSelected' : 'backgroundElement'}
                  style={[styles.button, (!isValid || addOrUpdateWeightLog.isPending) && styles.disabled]}>
                  <ThemedText type="smallBold">{addOrUpdateWeightLog.isPending ? '...' : t('common.save')}</ThemedText>
                </ThemedView>
              </Pressable>

              {addOrUpdateWeightLog.error ? (
                <ThemedText type="small" style={styles.error}>
                  {t('progress.saveError')}
                </ThemedText>
              ) : null}

              <ThemedView type="backgroundElement" style={styles.chartCard}>
                <WeightChart entries={chartEntries} />
              </ThemedView>

              {currentWeightKg !== null && goalWeightKg !== null && remainingKg !== null ? (
                <ThemedView type="backgroundElement" style={styles.summaryCard}>
                  <SummaryRow
                    label={t('progress.currentWeight')}
                    value={`${formatWeight(currentWeightKg, isImperial)} ${isImperial ? 'lb' : t('common.kg')}`}
                  />
                  <SummaryRow
                    label={t('progress.goal')}
                    value={`${formatWeight(goalWeightKg, isImperial)} ${isImperial ? 'lb' : t('common.kg')}`}
                  />
                  <SummaryRow
                    label={t('progress.remaining')}
                    value={`${formatWeight(Math.abs(remainingKg), isImperial)} ${isImperial ? 'lb' : t('common.kg')}`}
                  />
                </ThemedView>
              ) : null}

              {bmi !== null ? (
                <ThemedView type="backgroundElement" style={styles.summaryCard}>
                  <ThemedText type="subtitle">{t('bmi.title')}</ThemedText>
                  <SummaryRow
                    label={t('bmi.title')}
                    value={showBmiCategory ? `${bmi.toFixed(1)} · ${t(`bmi.${getBmiCategory(bmi)}`)}` : bmi.toFixed(1)}
                  />
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('bmi.note')}
                  </ThemedText>
                </ThemedView>
              ) : null}
            </>
          )}

          <Pressable
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.settingsButtonWrapper, pressed && styles.pressed]}>
            <ThemedView type="backgroundSelected" style={styles.settingsButton}>
              <ThemedText type="linkPrimary">{t('modals.settings')}</ThemedText>
            </ThemedView>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'stretch',
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.three,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  title: {
    fontSize: 32,
    lineHeight: 40,
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  chartCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
  },
  summaryCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  error: {
    color: '#E5484D',
  },
  settingsButtonWrapper: {
    paddingTop: Spacing.three,
  },
  settingsButton: {
    alignSelf: 'stretch',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

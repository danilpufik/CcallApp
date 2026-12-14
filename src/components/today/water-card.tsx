import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { ProgressBar } from '@/components/today/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { Button, Card } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useProfile } from '@/features/profile/use-profile';
import { buildWaterView } from '@/features/water-log/water-view';
import { useWaterLogs } from '@/features/water-log/use-water-logs';
import { useIsWaterLogSyncing } from '@/features/water-log/water-log-mutations';
import { formatCompactDecimal } from '@/lib/format-number';

const LITERS_THRESHOLD_ML = 1000;

type WaterCardProps = {
  date: string;
};

export function WaterCard({ date }: WaterCardProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();
  const { data: entries, isLoading, error, fetchStatus, addWaterLog } = useWaterLogs(date);

  // Called unconditionally regardless of whether the profile has loaded yet
  // (an empty userId just means the scope id never matches anything pending).
  const isSyncing = useIsWaterLogSyncing(profileQuery.data?.id ?? '', date);

  // A failure here (e.g. the migration hasn't been applied yet, so the
  // table doesn't exist) must not block the rest of the "Today" screen —
  // this card shows its own soft fallback instead of bubbling the error up.
  const isUnavailable = !!error || (fetchStatus === 'paused' && entries === undefined);

  if (isLoading || !profileQuery.data) {
    return null;
  }

  if (isUnavailable) {
    return (
      <Card style={styles.card}>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('water.unavailable')}
        </ThemedText>
      </Card>
    );
  }

  const view = buildWaterView(profileQuery.data, entries ?? []);
  // A long ml goal ("3650 мл") reads better in liters once it crosses 1 L —
  // display only, buildWaterView's own ml math is untouched.
  const useLiters = !view.isImperial && view.goalDisplay >= LITERS_THRESHOLD_ML;
  // The quick-add button always names its amount in the raw unit ("+ 250
  // мл") even when the card's own totals above are shown in liters.
  const rawUnitLabel = view.unitLabel === 'ml' ? t('common.ml') : view.unitLabel;
  const unitLabel = useLiters ? t('common.liters') : rawUnitLabel;
  const consumedText = useLiters
    ? formatCompactDecimal(view.consumedDisplay / 1000, i18n.language, 2)
    : view.consumedDisplay;
  const goalText = useLiters ? formatCompactDecimal(view.goalDisplay / 1000, i18n.language, 2) : view.goalDisplay;
  const firstQuickAmount = view.quickAmounts[0];

  // The details Pressable wraps only the info block; the quick-add Button is
  // its SIBLING inside the Card. Nesting a Button (a <button> on web) inside
  // a Pressable (also a <button>) is invalid DOM and made React warn.
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => router.push({ pathname: '/water-add', params: { date } })}
        accessibilityRole="button"
        accessibilityLabel={t('water.openDetails')}
        style={({ pressed }) => [styles.details, pressed && styles.pressed]}>
        <ThemedText type="caption" themeColor="textSecondary">
          {t('water.title')}
        </ThemedText>
        <ThemedText type="subtitle" numeric>
          {consumedText}
          <ThemedText type="caption" themeColor="textSecondary"> / {goalText} {unitLabel}</ThemedText>
        </ThemedText>
        <ProgressBar
          label={t('water.title')}
          consumed={view.consumedDisplay}
          target={view.goalDisplay}
          unit={unitLabel}
          variant="protein"
          thickness="thin"
          overTargetDanger={false}
          showLabel={false}
        />
        {isSyncing ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {t('sync.notSynced')}
          </ThemedText>
        ) : null}
      </Pressable>
      {firstQuickAmount ? (
        <Button variant="soft" size="sm" fullWidth onPress={() => addWaterLog.mutate(firstQuickAmount.amountMl)}>
          {t('water.quickAdd', { value: firstQuickAmount.displayValue, unit: rawUnitLabel })}
        </Button>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    gap: Spacing.two,
  },
  details: {
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.85,
  },
});

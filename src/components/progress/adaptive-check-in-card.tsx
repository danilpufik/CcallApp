import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, SectionHeader, Skeleton, useUndoToast } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { dismissAdaptiveCheckIn, useIsAdaptiveCheckInDismissed } from '@/features/adaptive/adaptive-dismissed-store';
import { useAdaptiveCheckIn } from '@/features/adaptive/use-adaptive-check-in';
import { getWeekStart } from '@/features/meal-plan/week';
import { useUpdateProfile } from '@/features/profile/use-profile';
import { AppError } from '@/lib/app-error';
import { macrosForCalorieTarget } from '@/lib/calorieMath';
import { getLocalDateString } from '@/lib/date';
import { formatNumber, formatSignedDecimal } from '@/lib/format-number';
import { haptic } from '@/lib/haptics';
import { useIsOnline } from '@/lib/network';

/** The free, MacroFactor-style weekly check-in — see
 * features/adaptive/adaptive-target.ts for the pure calculation and
 * use-adaptive-check-in.ts for the composed queries (no new DB queries). */
export function AdaptiveCheckInCard() {
  const { t, i18n } = useTranslation();
  const { showUndo } = useUndoToast();
  const { isLoading, isUnavailable, result, profile, latestWeightKg } = useAdaptiveCheckIn();
  const weekStart = getWeekStart(getLocalDateString());
  const isDismissed = useIsAdaptiveCheckInDismissed(weekStart);
  const updateProfile = useUpdateProfile();
  const isOnline = useIsOnline();
  const [applyError, setApplyError] = useState<string | null>(null);

  if (isLoading) {
    return <Skeleton height={120} />;
  }
  if (isUnavailable || result === null || profile === null || isDismissed) {
    return null;
  }

  async function handleApply() {
    if (result === null || result.status !== 'ok' || profile === null) {
      return;
    }
    const referenceWeightKg = Math.min(latestWeightKg ?? profile.weight_kg, profile.goal_weight_kg);
    const macros = macrosForCalorieTarget(result.suggestedTarget, referenceWeightKg);
    // Only the calorie target + the AUTO macro columns change — D9's manual
    // overrides (protein_target_g etc., see macro-targets.ts) are untouched.
    const previousPatch = {
      daily_calorie_target: profile.daily_calorie_target,
      daily_protein_g: profile.daily_protein_g,
      daily_carbs_g: profile.daily_carbs_g,
      daily_fat_g: profile.daily_fat_g,
    };
    const patch = {
      daily_calorie_target: result.suggestedTarget,
      daily_protein_g: macros.dailyProteinG,
      daily_carbs_g: macros.dailyCarbsG,
      daily_fat_g: macros.dailyFatG,
    };
    setApplyError(null);
    if (!isOnline) {
      updateProfile.mutate(patch);
      haptic.success();
      showUndo({
        message: t('adaptive.appliedMessage'),
        onUndo: () => updateProfile.mutate(previousPatch),
      });
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      haptic.success();
      showUndo({
        message: t('adaptive.appliedMessage'),
        onUndo: () => updateProfile.mutate(previousPatch),
      });
    } catch (e) {
      setApplyError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  function handleDismiss() {
    dismissAdaptiveCheckIn(weekStart);
  }

  return (
    <Card padded="large" style={styles.card}>
      <SectionHeader title={t('adaptive.cardTitle')} />

      {result.status === 'insufficient' ? (
        <>
          {result.missing.foodLogDays > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('adaptive.insufficientFoodLog', { count: result.missing.foodLogDays })}
            </ThemedText>
          ) : null}
          {result.missing.weightEntries > 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('adaptive.insufficientWeighIns', { count: result.missing.weightEntries })}
            </ThemedText>
          ) : null}
          {result.missing.foodLogDays === 0 && result.missing.weightEntries === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('adaptive.insufficientGeneric')}
            </ThemedText>
          ) : null}
        </>
      ) : result.status === 'on-track' ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {t('adaptive.onTrackMessage')}
          </ThemedText>
          <View style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('adaptive.estimatedTdeeLabel')}
            </ThemedText>
            <ThemedText type="small" numeric themeColor="textSecondary">
              {formatNumber(result.estimatedTdee, i18n.language)} {t('common.kcal')}
            </ThemedText>
          </View>
        </>
      ) : (
        <>
          <View style={styles.row}>
            <ThemedText type="default">{t('adaptive.estimatedTdeeLabel')}</ThemedText>
            <ThemedText type="default" numeric>
              {formatNumber(result.estimatedTdee, i18n.language)} {t('common.kcal')}
            </ThemedText>
          </View>
          <View style={styles.row}>
            <ThemedText type="default">{t('adaptive.weightTrendLabel')}</ThemedText>
            <ThemedText type="default" numeric>
              {formatSignedDecimal(result.slopeKgPerWeek, i18n.language, 2)} {t('settings.kgPerWeek')}
            </ThemedText>
          </View>
          <View style={styles.row}>
            <ThemedText type="default">{t('adaptive.suggestedTargetLabel')}</ThemedText>
            <ThemedText type="default" numeric>
              {formatNumber(result.suggestedTarget, i18n.language)} {t('common.kcal')} ({formatSignedDecimal(result.deltaFromCurrent, i18n.language, 0)})
            </ThemedText>
          </View>
          <ThemedText type="caption" themeColor="textSecondary">
            {t(`adaptive.confidence.${result.confidence}`)}
          </ThemedText>
          <View style={styles.buttonRow}>
            <Button variant="secondary" style={styles.buttonFlex} onPress={handleDismiss}>
              {t('adaptive.dismissButton')}
            </Button>
            <Button variant="primary" style={styles.buttonFlex} loading={updateProfile.isPending} onPress={handleApply}>
              {t('adaptive.applyButton')}
            </Button>
          </View>
          {applyError ? (
            <ThemedText type="small" themeColor="danger">
              {applyError}
            </ThemedText>
          ) : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Layout.cardGap,
  },
  buttonFlex: {
    flex: 1,
  },
});

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ProgressBar } from '@/components/today/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useProfile } from '@/features/profile/use-profile';
import { useWaterLogs } from '@/features/water-log/use-water-logs';
import { useIsWaterLogSyncing } from '@/features/water-log/water-log-mutations';
import { useTheme } from '@/hooks/use-theme';
import { parseNonNegativeInt } from '@/lib/parsers';
import { flOzToMl, mlToFlOz } from '@/lib/units';
import { getWaterGoalMl, WATER_QUICK_ADD_IMPERIAL_FL_OZ, WATER_QUICK_ADD_METRIC_ML } from '@/lib/water';

type WaterCardProps = {
  date: string;
};

export function WaterCard({ date }: WaterCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const profileQuery = useProfile();
  const { data: entries, isLoading, error, fetchStatus, addWaterLog, deleteLatest } = useWaterLogs(date);
  const [customText, setCustomText] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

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
      <ThemedView type="backgroundElement" style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('water.unavailable')}
        </ThemedText>
      </ThemedView>
    );
  }

  const isImperial = profileQuery.data.units_preference === 'imperial';
  const totalMl = (entries ?? []).reduce((sum, entry) => sum + entry.amount_ml, 0);
  const goalMl = getWaterGoalMl(profileQuery.data);

  const consumedDisplay = isImperial ? Math.round(mlToFlOz(totalMl)) : totalMl;
  const goalDisplay = isImperial ? Math.round(mlToFlOz(goalMl)) : goalMl;
  const unitLabel = isImperial ? 'fl oz' : t('common.ml');

  const quickAmounts = isImperial
    ? WATER_QUICK_ADD_IMPERIAL_FL_OZ.map((flOz) => ({ displayValue: flOz, amountMl: Math.round(flOzToMl(flOz)) }))
    : WATER_QUICK_ADD_METRIC_ML.map((ml) => ({ displayValue: ml, amountMl: ml }));

  function handleAddCustom() {
    const parsed = parseNonNegativeInt(customText);
    if (parsed === null) {
      setCustomError(t('water.invalidAmount'));
      return;
    }
    const amountMl = isImperial ? Math.round(flOzToMl(parsed)) : parsed;
    if (amountMl <= 0 || amountMl > 5000) {
      setCustomError(t('water.invalidAmount'));
      return;
    }
    setCustomError(null);
    addWaterLog.mutate(amountMl);
    setCustomText('');
  }

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ProgressBar label={t('water.title')} consumed={consumedDisplay} target={goalDisplay} unit={unitLabel} />

      {isSyncing ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('sync.notSynced')}
        </ThemedText>
      ) : null}

      <View style={styles.quickRow}>
        {quickAmounts.map((amount) => (
          <Pressable
            key={amount.displayValue}
            onPress={() => {
              setCustomError(null);
              addWaterLog.mutate(amount.amountMl);
            }}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={styles.quickButton}>
              <ThemedText type="small">
                {amount.displayValue} {unitLabel}
              </ThemedText>
            </ThemedView>
          </Pressable>
        ))}
      </View>

      <View style={styles.field}>
        <View style={styles.inlineRow}>
          <ThemedView type="backgroundSelected" style={styles.textInputWrapper}>
            <TextInput
              value={customText}
              onChangeText={(text) => {
                setCustomText(text);
                setCustomError(null);
              }}
              placeholder={`${t('water.custom')} (${unitLabel})`}
              placeholderTextColor={theme.textSecondary}
              keyboardType="number-pad"
              style={[styles.input, { color: theme.text }]}
            />
          </ThemedView>
          <Pressable onPress={handleAddCustom} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={styles.addButton}>
              <ThemedText type="smallBold">{t('addFoodLog.addButton')}</ThemedText>
            </ThemedView>
          </Pressable>
        </View>
        {customError ? (
          <ThemedText type="small" style={styles.error}>
            {customError}
          </ThemedText>
        ) : null}
      </View>

      <Pressable
        onPress={() => {
          setCustomError(null);
          deleteLatest();
        }}
        disabled={(entries ?? []).length === 0}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView
          type="backgroundElement"
          style={[styles.undoButton, (entries ?? []).length === 0 && styles.disabled]}>
          <ThemedText type="small">{t('water.undoLast')}</ThemedText>
        </ThemedView>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  quickButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  field: {
    gap: Spacing.one,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  textInputWrapper: {
    flex: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  input: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    padding: 0,
  },
  addButton: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    justifyContent: 'center',
  },
  undoButton: {
    alignSelf: 'stretch',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
  error: {
    color: '#E5484D',
  },
});

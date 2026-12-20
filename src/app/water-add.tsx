import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProgressBar } from '@/components/today/progress-bar';
import { NumberField } from '@/components/form/number-field';
import { Button, CenteredColumn, Chip, ScreenFadeIn, ScreenGlow, useUndoToast } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { isValidPlanDate } from '@/features/meal-plan/plan-form';
import { useProfile } from '@/features/profile/use-profile';
import { buildWaterView } from '@/features/water-log/water-view';
import { useWaterLogs } from '@/features/water-log/use-water-logs';
import { getLocalDateString } from '@/lib/date';
import { haptic } from '@/lib/haptics';
import { asString, parseNonNegativeInt } from '@/lib/parsers';
import { flOzToMl } from '@/lib/units';

export default function WaterAddScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ date?: string }>();
  const rawDate = asString(params.date);
  const date = rawDate && isValidPlanDate(rawDate) ? rawDate : getLocalDateString();

  const profileQuery = useProfile();
  const { data: entries, addWaterLog, deleteLatest } = useWaterLogs(date);
  const { showUndo } = useUndoToast();
  const [customText, setCustomText] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  if (!profileQuery.data) {
    return null;
  }

  const view = buildWaterView(profileQuery.data, entries ?? []);
  const unitLabel = view.unitLabel === 'ml' ? t('common.ml') : view.unitLabel;
  const hasEntries = (entries ?? []).length > 0;

  function handleAddCustom() {
    const parsed = parseNonNegativeInt(customText);
    if (parsed === null) {
      setCustomError(t('water.invalidAmount'));
      return;
    }
    const amountMl = view.isImperial ? Math.round(flOzToMl(parsed)) : parsed;
    if (amountMl <= 0 || amountMl > 5000) {
      setCustomError(t('water.invalidAmount'));
      return;
    }
    setCustomError(null);
    haptic.success();
    addWaterLog.mutate(amountMl);
    setCustomText('');
  }

  function handleUndoLastPress() {
    const deleted = deleteLatest();
    if (deleted) {
      showUndo({
        message: t('common.deletedMessage'),
        onUndo: () => addWaterLog.mutate(deleted.amount_ml),
      });
    }
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('water.title') }} />
      <ScreenFadeIn>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <ProgressBar
            label={t('water.title')}
            consumed={view.consumedDisplay}
            target={view.goalDisplay}
            unit={unitLabel}
            variant="protein"
            overTargetDanger={false}
          />
        </View>

        <View style={styles.chipRow}>
          {view.quickAmounts.map((amount) => (
            <Chip
              key={amount.displayValue}
              label={t('water.quickAdd', { value: amount.displayValue, unit: unitLabel })}
              onPress={() => {
                setCustomError(null);
                haptic.success();
                addWaterLog.mutate(amount.amountMl);
              }}
            />
          ))}
        </View>

        <View style={styles.customRow}>
          <View style={styles.customField}>
            <NumberField
              label={t('water.custom')}
              value={customText}
              onChangeText={(text) => {
                setCustomText(text);
                setCustomError(null);
              }}
              suffix={unitLabel}
              keyboardType="number-pad"
              error={customError ?? undefined}
            />
          </View>
          <Button variant="primary" onPress={handleAddCustom}>
            {t('addFoodLog.addButton')}
          </Button>
        </View>

        <Button
          variant="secondary"
          fullWidth
          disabled={!hasEntries}
          onPress={() => {
            setCustomError(null);
            handleUndoLastPress();
          }}>
          {t('water.undoLast')}
        </Button>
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
    padding: Spacing.four,
    gap: Spacing.four,
  },
  card: {
    gap: Spacing.three,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  customField: {
    flex: 1,
  },
});

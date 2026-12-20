import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, ScreenFadeIn, ScreenGlow, Toggle } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { defaultMealTypeForHour } from '@/features/food-log/default-meal';
import { getMealTypeOptions, parseMealTypeParam } from '@/features/food-log/meal-types';
import { useFoodLogs } from '@/features/food-log/use-today-food-logs';
import { templateFromLogEntries, templateTotals, validateTemplateName } from '@/features/meal-templates/meal-template';
import { useMealTemplates } from '@/features/meal-templates/use-meal-templates';
import { useTheme } from '@/hooks/use-theme';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { formatDecimal, formatNumber } from '@/lib/format-number';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';
import { asString } from '@/lib/parsers';

export default function MealTemplateSaveScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const isOnline = useIsOnline();
  const params = useLocalSearchParams<{ date?: string; mealType?: string }>();
  const date = asString(params.date) ?? getLocalDateString();
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);
  const mealType = parseMealTypeParam(params.mealType, defaultMealTypeForHour(new Date().getHours()));
  const mealLabel = mealTypeOptions.find((option) => option.value === mealType)?.label ?? '';

  const { data: dayEntries } = useFoodLogs(date);
  // A snapshot at mount — this is a short, single-purpose flow, not a live
  // view of the day, so nothing else is expected to change these entries
  // while this screen is open.
  const mealEntries = useMemo(() => (dayEntries ?? []).filter((entry) => entry.meal_type === mealType), [dayEntries, mealType]);

  const [name, setName] = useState(mealLabel);
  // Tracks what the user switched OFF (everything is included by default),
  // so entries that load after mount are still included — never a stale
  // empty snapshot that would leave the Save button permanently disabled.
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());
  const { addMealTemplate } = useMealTemplates();

  function toggleIncluded(id: string) {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const includedEntries = mealEntries.filter((entry) => !excludedIds.has(entry.id));
  const draft = templateFromLogEntries(includedEntries, name);
  const totals = templateTotals(draft.items);
  const nameValidation = validateTemplateName(name);
  const canSave = nameValidation.ok && draft.items.length > 0;

  function handleSave() {
    if (!canSave || !nameValidation.ok) {
      return;
    }
    addMealTemplate.mutate({ name: nameValidation.value, items: draft.items }, isOnline ? { onSuccess: () => goBackOr(router) } : undefined);
    if (!isOnline) {
      // Queued (see meal-template-mutations.ts): the optimistic update
      // already landed in the cache, nothing to wait for here.
      goBackOr(router);
    }
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <ScreenFadeIn>
        <CenteredColumn>
          <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
            <AuthField label={t('mealTemplates.nameLabel')} value={name} onChangeText={setName} autoCapitalize="sentences" />

            <View style={styles.field}>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('mealTemplates.itemsSectionLabel')}
              </ThemedText>
              <View>
                {mealEntries.map((entry, index) => (
                  <View
                    key={entry.id}
                    style={[styles.itemRow, index < mealEntries.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }]}>
                    <View style={styles.itemTexts}>
                      <ThemedText type="default" numberOfLines={1}>
                        {entry.name}
                      </ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary">
                        {formatNumber(entry.calories, i18n.language)} {t('common.kcal')}
                      </ThemedText>
                    </View>
                    <Toggle value={!excludedIds.has(entry.id)} onValueChange={() => toggleIncluded(entry.id)} accessibilityLabel={entry.name} />
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.totalsCard}>
              <ThemedText type="default">{t('mealTemplates.totalLabel', { kcal: formatNumber(totals.calories, i18n.language) })}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('today.proteinShort')} {formatDecimal(totals.proteinG, i18n.language, 1)} · {t('today.carbsShort')}{' '}
                {formatDecimal(totals.carbsG, i18n.language, 1)} · {t('today.fatShort')} {formatDecimal(totals.fatG, i18n.language, 1)}
              </ThemedText>
            </View>

            {addMealTemplate.error ? (
              <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
                {addMealTemplate.error instanceof AppError ? t(addMealTemplate.error.i18nKey) : t('common.genericError')}
              </ThemedText>
            ) : null}
          </ScrollView>

          <View style={[styles.bottomButtonWrap, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
            <Button variant="primary" size="md" fullWidth disabled={!canSave} loading={addMealTemplate.isPending} onPress={handleSave}>
              {t('mealTemplates.saveButton')}
            </Button>
          </View>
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
  field: {
    gap: Spacing.two,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: Layout.minTouch,
    paddingVertical: Spacing.two,
  },
  itemTexts: {
    flex: 1,
    gap: Spacing.half,
  },
  totalsCard: {
    gap: Spacing.one,
  },
  bottomButtonWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
});

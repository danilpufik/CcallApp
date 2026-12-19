import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, CenteredColumn, DashedNote, Skeleton, useConfirmDialog } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { defaultMealTypeForHour } from '@/features/food-log/default-meal';
import { getMealTypeOptions, parseMealTypeParam } from '@/features/food-log/meal-types';
import { templateTotals, type MealTemplate } from '@/features/meal-templates/meal-template';
import { useAddMealTemplate, useMealTemplates } from '@/features/meal-templates/use-meal-templates';
import { useTheme } from '@/hooks/use-theme';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format-number';
import { goBackOr } from '@/lib/navigation';
import { asString } from '@/lib/parsers';

export default function MealTemplatesScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const { confirm } = useConfirmDialog();
  const params = useLocalSearchParams<{ date?: string; mealType?: string }>();
  const date = asString(params.date) ?? getLocalDateString();
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);
  const mealType = parseMealTypeParam(params.mealType, defaultMealTypeForHour(new Date().getHours()));
  const mealLabel = mealTypeOptions.find((option) => option.value === mealType)?.label ?? '';

  const { data: templates, isLoading, deleteMealTemplate } = useMealTemplates();
  const { addTemplate, isAdding, error } = useAddMealTemplate(date);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function handleDelete(template: MealTemplate) {
    confirm({
      title: t('confirm.deleteTitle', { name: template.name }),
      message: t('confirm.deleteTemplateMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: () => deleteMealTemplate.mutate(template.id),
    });
  }

  async function handleAdd(template: MealTemplate) {
    const ok = await addTemplate(template.items, mealType);
    if (ok) {
      goBackOr(router);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <CenteredColumn>
        <ScrollView contentContainerStyle={styles.content}>
          {isLoading ? (
            <Skeleton height={64} />
          ) : (templates ?? []).length === 0 ? (
            <DashedNote label={t('mealTemplates.emptyStateText')} />
          ) : (
            (templates ?? []).map((template) => {
              const totals = templateTotals(template.items);
              const expanded = expandedId === template.id;
              const countLabel = t('mealTemplates.itemsCountLabel', { count: template.items.length });
              return (
                <Card key={template.id} padded={false} style={styles.templateCard}>
                  <Pressable
                    onPress={() => setExpandedId(expanded ? null : template.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${template.name}, ${countLabel}`}
                    accessibilityState={{ expanded }}
                    style={({ pressed }) => [styles.headerRow, pressed && styles.pressed]}>
                    <View style={styles.headerTexts}>
                      <ThemedText type="default" numberOfLines={1}>
                        {template.name}
                      </ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary">
                        {countLabel} · {formatNumber(totals.calories, i18n.language)} {t('common.kcal')}
                      </ThemedText>
                    </View>
                    <Pressable
                      onPress={() => handleDelete(template)}
                      hitSlop={13}
                      accessibilityRole="button"
                      accessibilityLabel={t('common.delete')}
                      style={({ pressed }) => pressed && styles.pressed}>
                      <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={18} tintColor={theme.textSecondary} />
                    </Pressable>
                  </Pressable>

                  {expanded ? (
                    <View style={[styles.expanded, { borderTopColor: theme.border }]}>
                      {template.items.map((item, index) => (
                        <View key={index} style={styles.itemLine}>
                          <ThemedText type="small" numberOfLines={1} style={styles.itemName}>
                            {item.name}
                          </ThemedText>
                          <ThemedText type="small" themeColor="textSecondary" numeric>
                            {formatNumber(item.calories, i18n.language)} {t('common.kcal')}
                          </ThemedText>
                        </View>
                      ))}
                      <ThemedText type="caption" themeColor="textSecondary">
                        {t('mealTemplates.willAddLabel', { kcal: formatNumber(totals.calories, i18n.language) })}
                      </ThemedText>
                      {error ? (
                        <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
                          {error instanceof AppError ? t(error.i18nKey) : t('common.genericError')}
                        </ThemedText>
                      ) : null}
                      <Button variant="primary" size="sm" fullWidth loading={isAdding} onPress={() => handleAdd(template)}>
                        {t('mealTemplates.addToMealButton', { meal: mealLabel })}
                      </Button>
                    </View>
                  ) : null}
                </Card>
              );
            })
          )}
        </ScrollView>
      </CenteredColumn>
    </SafeAreaView>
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
  templateCard: {
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: Layout.minTouch,
    paddingHorizontal: Layout.cardPadding,
    paddingVertical: Spacing.two,
  },
  headerTexts: {
    flex: 1,
    gap: Spacing.half,
  },
  expanded: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: Layout.cardPadding,
    gap: Spacing.two,
  },
  itemLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  itemName: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
});

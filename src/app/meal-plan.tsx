import { Stack, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProgressTrack } from '@/components/today/progress-bar';
import { computeProgressRatio, resolveFillColorKey } from '@/components/today/progress-ratio';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, CenteredColumn, Stepper, useConfirmDialog } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import type { MealType } from '@/features/food-log/use-today-food-logs';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import { isDayCollapsedByDefault } from '@/features/meal-plan/day-collapse';
import { PLAN_SERVINGS_LIMITS } from '@/features/meal-plan/plan-form';
import { formatRangeLabel, getWeekStart, shiftWeek, weekDates } from '@/features/meal-plan/week';
import { dayTotals } from '@/features/meal-plan/plan-nutrition';
import type { MealPlanEntry } from '@/features/meal-plan/plan-types';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { portionForLog, perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import type { Recipe } from '@/features/recipes/recipe-types';
import { useRecipes } from '@/features/recipes/use-recipes';
import { useProfile } from '@/features/profile/use-profile';
import { useAfterFirstPaint } from '@/hooks/use-after-first-paint';
import { useTheme } from '@/hooks/use-theme';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { formatCompactDecimal } from '@/lib/format-number';
import { stepValue } from '@/lib/step-value';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
// Pads the real touch target up to Layout.minTouch without growing the
// addEntryButton's own visual height (32) — same idiom as Button's sm size.
const ADD_ENTRY_HIT_SLOP = Math.ceil((Layout.minTouch - 32) / 2);

// Reuses reminders.weekday1..7 (1=Mon..7=Sun, same convention as this
// feature's week.ts) rather than introducing a second set of weekday labels.
function dayCardHeader(dateString: string, t: (key: string) => string): string {
  const [, month, day] = dateString.split('-');
  const [year, m, d] = dateString.split('-').map(Number);
  const jsWeekday = new Date(year!, m! - 1, d).getDay(); // 0=Sun..6=Sat
  const ourWeekday = jsWeekday === 0 ? 7 : jsWeekday;
  return `${t(`reminders.weekday${ourWeekday}`)}, ${day}.${month}`;
}

function PlanEntryRow({
  entry,
  recipe,
  onChangeServings,
  onAddToLog,
  onRemove,
}: {
  entry: MealPlanEntry;
  recipe: Recipe | undefined;
  onChangeServings: (servings: number) => void;
  onAddToLog: () => void;
  onRemove: () => void;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const { confirm } = useConfirmDialog();

  function pressRemove() {
    confirm({
      title: t('confirm.deleteTitle', { name: recipe?.name ?? t('mealPlan.recipeUnavailable') }),
      message: t('confirm.deleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: onRemove,
    });
  }

  if (!recipe) {
    return (
      <View style={[styles.entryRow, { backgroundColor: theme.background }]}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('mealPlan.recipeUnavailable')}
        </ThemedText>
        <Pressable onPress={pressRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('common.delete')}
          </ThemedText>
        </Pressable>
      </View>
    );
  }

  const calories = Math.round(perServing(recipeTotals(recipe.ingredients), recipe.servings).calories * entry.servings);

  return (
    <Animated.View style={styles.entryWrapper} layout={LinearTransition.duration(Duration.base).reduceMotion(ReduceMotion.System)}>
      <Pressable onPress={() => setExpanded((prev) => !prev)} style={({ pressed }) => pressed && styles.pressed}>
        <View style={[styles.entryRow, { backgroundColor: theme.background }]}>
          <View style={styles.entryInfo}>
            <ThemedText type="smallBold">{recipe.name}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {formatCompactDecimal(entry.servings, i18n.language)} {t('mealPlan.servingsShort')}
            </ThemedText>
          </View>
          <ThemedText type="smallBold" numeric>
            {calories}
          </ThemedText>
        </View>
      </Pressable>
      {expanded ? (
        <Animated.View
          style={styles.entryActions}
          entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
          <Stepper
            display={formatCompactDecimal(entry.servings, i18n.language)}
            onDecrement={() => onChangeServings(stepValue(entry.servings, -PLAN_SERVINGS_LIMITS.STEP, PLAN_SERVINGS_LIMITS.MIN, PLAN_SERVINGS_LIMITS.MAX))}
            onIncrement={() => onChangeServings(stepValue(entry.servings, PLAN_SERVINGS_LIMITS.STEP, PLAN_SERVINGS_LIMITS.MIN, PLAN_SERVINGS_LIMITS.MAX))}
            decrementLabel={t('common.decrease')}
            incrementLabel={t('common.increase')}
          />
          <Button variant="soft" size="sm" onPress={onAddToLog}>
            {t('recipes.addToLogButton')}
          </Button>
          <Pressable onPress={pressRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('common.delete')}
            </ThemedText>
          </Pressable>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export default function MealPlanScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const ready = useAfterFirstPaint();
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);
  const [weekStart, setWeekStart] = useState(() => getWeekStart(getLocalDateString()));
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const dates = useMemo(() => weekDates(weekStart), [weekStart]);
  const weekEnd = dates[6]!;

  const recipesQuery = useRecipes();
  const planQuery = useMealPlan(weekStart);
  const profileQuery = useProfile();

  const recipesById = useMemo(
    () => new Map((recipesQuery.data ?? []).map((recipe) => [recipe.id, recipe])),
    [recipesQuery.data]
  );

  function goToPickRecipe(date: string, mealType: MealType) {
    router.push({ pathname: '/plan-pick-recipe', params: { date, mealType } });
  }

  function expandDay(date: string) {
    setExpandedDates((prev) => new Set(prev).add(date));
  }

  function handleAddToLog(entry: MealPlanEntry, recipe: Recipe) {
    const amounts = portionForLog(perServing(recipeTotals(recipe.ingredients), recipe.servings), entry.servings);
    router.push({
      pathname: '/add-food-log',
      params: {
        date: entry.date,
        mealType: entry.meal_type,
        name: recipe.name,
        calories: String(amounts.calories),
        protein: String(amounts.protein),
        carbs: String(amounts.carbs),
        fat: String(amounts.fat),
      },
    });
  }

  const isPausedNoCache =
    (recipesQuery.isPending && recipesQuery.fetchStatus === 'paused') || (planQuery.isPending && planQuery.fetchStatus === 'paused');
  const isLoading = recipesQuery.isPending || planQuery.isPending;
  const loadError = recipesQuery.error ?? planQuery.error;
  const calorieTarget = profileQuery.data?.daily_calorie_target ?? null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('mealPlan.title') }} />
      <CenteredColumn>
      <View style={styles.header}>
        <Pressable
          onPress={() => setWeekStart((prev) => shiftWeek(prev, -1))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('mealPlan.prevWeek')}
          style={styles.weekIconButton}>
          <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} size={22} tintColor={theme.textSecondary} />
        </Pressable>
        <Pressable
          onPress={() => setWeekStart(getWeekStart(getLocalDateString()))}
          accessibilityRole="button"
          accessibilityLabel={t('mealPlan.thisWeekButton')}
          style={({ pressed }) => pressed && styles.pressed}>
          <View style={styles.weekLabel}>
            <ThemedText type="default" style={styles.weekRangeText} numeric>
              {formatRangeLabel(weekStart, weekEnd)}
            </ThemedText>
            <ThemedText type="caption" themeColor="primary" style={styles.thisWeekText}>
              {t('mealPlan.thisWeekButton')}
            </ThemedText>
          </View>
        </Pressable>
        <Pressable
          onPress={() => setWeekStart((prev) => shiftWeek(prev, 1))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('mealPlan.nextWeek')}
          style={styles.weekIconButton}>
          <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={22} tintColor={theme.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.shoppingListButtonWrap}>
        <Button variant="soft" fullWidth onPress={() => router.push({ pathname: '/shopping-list', params: { weekStart } })}>
          {t('shoppingList.title')}
        </Button>
      </View>

      {isPausedNoCache ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('offline.noCachedData')}
        </ThemedText>
      ) : isLoading ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {t('common.loading')}
        </ThemedText>
      ) : loadError ? (
        <ThemedText type="small" themeColor="danger" style={styles.centerText}>
          {loadError instanceof AppError ? t(loadError.i18nKey) : t('common.loadError')}
        </ThemedText>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {dates.map((date) => {
            const dayEntries = (planQuery.data ?? []).filter((entry) => entry.date === date);
            const totals = dayTotals(dayEntries, recipesById);
            const isToday = date === getLocalDateString();
            const collapsed = !expandedDates.has(date) && isDayCollapsedByDefault(dayEntries.length, isToday);
            const hasTarget = calorieTarget !== null && calorieTarget > 0;
            const ratio = hasTarget ? computeProgressRatio(totals.calories, calorieTarget) : null;
            const trackColor = ratio ? theme[resolveFillColorKey('primary', ratio.isOver, true)] : theme.primary;

            if (collapsed) {
              return (
                <Animated.View
                  key={date}
                  entering={ready ? FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System) : undefined}
                  exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                  <Pressable onPress={() => expandDay(date)} style={({ pressed }) => pressed && styles.pressed}>
                    <Card style={styles.collapsedDayCard}>
                      <ThemedText type="smallBold">{dayCardHeader(date, t)}</ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary">
                        {t('mealPlan.emptyDay')} · {t('mealPlan.addEntryButton')}
                      </ThemedText>
                    </Card>
                  </Pressable>
                </Animated.View>
              );
            }

            return (
              <Animated.View
                key={date}
                entering={ready ? FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System) : undefined}
                exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                <Card selected={isToday} style={styles.dayCard}>
                <View style={styles.dayCardHeaderRow}>
                  <View style={styles.dayCardTitleRow}>
                    <ThemedText type="headline">{dayCardHeader(date, t)}</ThemedText>
                    {isToday ? (
                      <View style={[styles.todayPill, { backgroundColor: theme.primary }]}>
                        <ThemedText type="caption" themeColor="onPrimary" style={styles.todayPillText}>
                          {t('today.tabLabel')}
                        </ThemedText>
                      </View>
                    ) : null}
                  </View>
                  <ThemedText type="caption" themeColor="textSecondary" numeric style={styles.dayCaloriesText}>
                    {hasTarget
                      ? t('mealPlan.dayCaloriesSummary', { planned: Math.round(totals.calories), target: calorieTarget })
                      : t('mealPlan.dayCaloriesSummaryNoTarget', { planned: Math.round(totals.calories) })}
                  </ThemedText>
                </View>

                {ratio ? <ProgressTrack widthPercent={ratio.widthPercent} color={trackColor} thickness="thin" /> : null}

                {MEAL_TYPES.map((mealType) => {
                  const mealEntries = dayEntries.filter((entry) => entry.meal_type === mealType);
                  const mealLabel = mealTypeOptions.find((option) => option.value === mealType)?.label ?? mealType;
                  return (
                    <View key={mealType} style={styles.mealSection}>
                      <View style={styles.mealSectionHeader}>
                        <ThemedText type="label" themeColor="textSecondary" style={styles.mealLabel}>
                          {mealLabel}
                        </ThemedText>
                        <Pressable
                          onPress={() => goToPickRecipe(date, mealType)}
                          hitSlop={ADD_ENTRY_HIT_SLOP}
                          accessibilityRole="button"
                          accessibilityLabel={t('mealPlan.addEntryButton')}
                          style={({ pressed }) => [styles.addEntryButton, pressed && styles.pressed]}>
                          <ThemedText type="default" themeColor="primary" style={styles.addEntryText}>
                            {t('mealPlan.addEntryButton')}
                          </ThemedText>
                        </Pressable>
                      </View>
                      {mealEntries.map((entry) => {
                        const recipe = recipesById.get(entry.recipe_id);
                        return (
                          <Animated.View
                            key={entry.id}
                            entering={ready ? FadeInDown.duration(Duration.base).reduceMotion(ReduceMotion.System) : undefined}
                            exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                            layout={LinearTransition.duration(Duration.base).reduceMotion(ReduceMotion.System)}>
                            <PlanEntryRow
                              entry={entry}
                              recipe={recipe}
                              onChangeServings={(servings) => planQuery.updateEntry.mutate({ id: entry.id, servings, meal_type: entry.meal_type })}
                              onAddToLog={() => recipe && handleAddToLog(entry, recipe)}
                              onRemove={() => planQuery.deleteEntry.mutate(entry.id)}
                            />
                          </Animated.View>
                        );
                      })}
                    </View>
                  );
                })}
                </Card>
              </Animated.View>
            );
          })}
        </ScrollView>
      )}
      </CenteredColumn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.screenPadding,
    paddingVertical: Spacing.two,
  },
  weekIconButton: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekLabel: {
    alignItems: 'center',
  },
  weekRangeText: {
    ...interFont(600),
  },
  thisWeekText: {
    ...interFont(600),
  },
  shoppingListButtonWrap: {
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: Spacing.two,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  collapsedDayCard: {
    minHeight: 52,
    gap: Spacing.half,
    justifyContent: 'center',
  },
  dayCard: {
    gap: Spacing.two,
  },
  dayCardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  dayCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  todayPill: {
    height: 22,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayPillText: {
    fontSize: 11,
    lineHeight: 14,
    ...interFont(600),
  },
  dayCaloriesText: {
    textAlign: 'right',
    flexShrink: 1,
  },
  mealSection: {
    gap: Spacing.one,
  },
  mealSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mealLabel: {
    textTransform: 'uppercase',
  },
  addEntryButton: {
    minHeight: 32,
    justifyContent: 'center',
  },
  addEntryText: {
    fontSize: 14,
    lineHeight: 18,
    ...interFont(600),
  },
  entryWrapper: {
    gap: Spacing.one,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: Spacing.two,
  },
  entryInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  entryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  centerText: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
  pressed: {
    opacity: 0.7,
  },
});

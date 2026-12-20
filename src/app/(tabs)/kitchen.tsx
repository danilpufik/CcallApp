import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, SlideInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button, EnterStagger, ListRow, ScreenGlow, Skeleton } from '@/components/ui';
import { Spring } from '@/constants/motion';
import { BottomTabInset, interFont, Layout, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { computePlanDayTotals } from '@/features/meal-plan/plan-day-totals';
import { getWeekStart, weekDates } from '@/features/meal-plan/week';
import { useMealTemplates } from '@/features/meal-templates/use-meal-templates';
import { startDraft } from '@/features/recipes/recipe-draft-store';
import { useRecipes } from '@/features/recipes/use-recipes';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { useStickyButtonMotion } from '@/hooks/use-sticky-button-motion';
import { useTheme } from '@/hooks/use-theme';
import { weekdayShort } from '@/lib/chart-geometry';
import { getLocalDateString } from '@/lib/date';

const PLAN_STRIP_DAYS = 5;

function RowIcon({ name, tone }: { name: SymbolViewProps['name']; tone: 'fat' | 'carbs' | 'protein' | 'primary' }) {
  const theme = useTheme();
  const background = tone === 'primary' ? theme.primarySoft : theme[`${tone}Soft`];
  const color = tone === 'primary' ? theme.primary : theme[`on${tone.charAt(0).toUpperCase()}${tone.slice(1)}Soft` as 'onFatSoft' | 'onCarbsSoft' | 'onProteinSoft'];
  return (
    <View style={[styles.rowIcon, { backgroundColor: background }]}>
      <SymbolView name={name} size={18} tintColor={color} />
    </View>
  );
}

function ChevronRight() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={theme.textSecondary} />;
}

function PlanDayPill({ date, label, calories, onPress }: { date: string; label: string; calories: number | null; onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hasPlan = calories !== null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hasPlan ? `${label}, ${calories} ${t('common.kcal')}` : `${label}, ${t('kitchen.nothingPlanned')}`}
      style={({ pressed }) => [
        styles.planPill,
        hasPlan
          ? { backgroundColor: theme.primarySoft, borderWidth: 1, borderColor: theme.primary }
          : { borderWidth: 1, borderColor: theme.border, borderStyle: 'dashed' },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="caption" themeColor={hasPlan ? 'onPrimarySoft' : 'textSecondary'}>
        {label}
      </ThemedText>
      <ThemedText type="small" themeColor={hasPlan ? 'onPrimarySoft' : 'textSecondary'} numeric>
        {hasPlan ? calories : '+'}
      </ThemedText>
    </Pressable>
  );
}

export default function KitchenScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();

  const { onScroll: onStickyScroll, style: stickyButtonStyle } = useStickyButtonMotion();

  const weekStart = getWeekStart(getLocalDateString());
  const mealPlanQuery = useMealPlan(weekStart);
  const recipesQuery = useRecipes();
  const savedFoodsQuery = useSavedFoods();
  const mealTemplatesQuery = useMealTemplates();

  const isLoading = mealPlanQuery.isLoading || recipesQuery.isLoading || savedFoodsQuery.isLoading;
  const loadError = mealPlanQuery.error ?? recipesQuery.error ?? savedFoodsQuery.error;
  const isPausedWithoutData =
    (mealPlanQuery.fetchStatus === 'paused' && mealPlanQuery.data === undefined) ||
    (recipesQuery.fetchStatus === 'paused' && recipesQuery.data === undefined) ||
    (savedFoodsQuery.fetchStatus === 'paused' && savedFoodsQuery.data === undefined);

  const plannedCount = mealPlanQuery.data?.length ?? 0;
  const recipesCount = recipesQuery.data?.length ?? 0;
  const savedFoodsCount = savedFoodsQuery.data?.length ?? 0;
  const mealTemplatesCount = mealTemplatesQuery.data?.length ?? 0;

  const planStripDates = weekDates(weekStart).slice(0, PLAN_STRIP_DAYS);
  const planDayTotals = computePlanDayTotals(planStripDates, mealPlanQuery.data ?? [], recipesQuery.data ?? []);

  function goToCreateRecipe() {
    startDraft(null);
    router.push('/recipe-edit');
  }

  return (
    <ThemedView style={styles.container}>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <Animated.ScrollView style={styles.scroll} contentContainerStyle={styles.content} onScroll={onStickyScroll} scrollEventThrottle={16}>
          <View style={styles.header}>
            <ThemedText type="title">{t('kitchen.title')}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('kitchen.subtitle')}
            </ThemedText>
          </View>

          {isLoading ? (
            <>
              <Skeleton height={80} />
              <Skeleton height={64} />
              <Skeleton height={64} />
              <Skeleton height={64} />
              <Skeleton height={64} />
            </>
          ) : loadError ? (
            <ThemedText type="small" themeColor="danger" style={styles.statusText}>
              {t('common.loadError')}
            </ThemedText>
          ) : isPausedWithoutData ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
              {t('offline.noCachedData')}
            </ThemedText>
          ) : (
            <>
              <EnterStagger index={0} style={styles.planSection}>
                <View style={styles.planHeaderRow}>
                  <ThemedText type="default" style={styles.boldText}>
                    {t('mealPlan.title')}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {plannedCount > 0 ? t('kitchen.plannedThisWeek', { count: plannedCount }) : t('kitchen.nothingPlanned')}
                  </ThemedText>
                </View>
                <View style={styles.planStripRow}>
                  {planStripDates.map((date, index) => (
                    <PlanDayPill
                      key={date}
                      date={date}
                      label={weekdayShort(date, i18n.language) ?? String(index + 1)}
                      calories={planDayTotals[index]?.calories ?? null}
                      onPress={() => router.push('/meal-plan')}
                    />
                  ))}
                </View>
              </EnterStagger>

              <EnterStagger index={1}>
                <ListRow
                  title={t('recipes.title')}
                  subtitle={recipesCount > 0 ? t('kitchen.recipesCount', { count: recipesCount }) : t('recipes.emptyList')}
                  left={<RowIcon name={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }} tone="fat" />}
                  right={<ChevronRight />}
                  divider
                  onPress={() => router.push('/recipes')}
                />
                <ListRow
                  title={t('shoppingList.title')}
                  left={<RowIcon name={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }} tone="carbs" />}
                  right={<ChevronRight />}
                  divider
                  onPress={() => router.push('/shopping-list')}
                />
                <ListRow
                  title={t('savedFoods.title')}
                  subtitle={savedFoodsCount > 0 ? t('kitchen.savedFoodsCount', { count: savedFoodsCount }) : t('savedFoods.emptyList')}
                  left={<RowIcon name={{ ios: 'star', android: 'star', web: 'star' }} tone="protein" />}
                  right={<ChevronRight />}
                  divider
                  onPress={() => router.push({ pathname: '/food-search', params: { tab: 'saved' } })}
                />
                <ListRow
                  title={t('mealTemplates.title')}
                  subtitle={mealTemplatesCount > 0 ? t('kitchen.mealTemplatesCount', { count: mealTemplatesCount }) : t('mealTemplates.emptyStateText')}
                  left={<RowIcon name={{ ios: 'square.stack', android: 'content_copy', web: 'content_copy' }} tone="primary" />}
                  right={<ChevronRight />}
                  onPress={() => router.push('/meal-templates')}
                />
              </EnterStagger>
            </>
          )}
        </Animated.ScrollView>

        {!isLoading && !loadError && !isPausedWithoutData ? (
          // Two separate Animated.View nodes, not one with both props: the
          // outer only ever plays its one-shot `entering` (first mount),
          // the inner only ever carries the ongoing scroll-driven
          // `useAnimatedStyle` — mixing a declarative entering transition
          // and a continuously-updating worklet style on the same node is
          // the kind of pattern that's crashed natively elsewhere in this
          // redesign (see motion-worklet-safety.test.ts's sibling fix).
          <Animated.View
            entering={SlideInUp.springify()
              .damping(Spring.pop.damping)
              .stiffness(Spring.pop.stiffness)
              .mass(Spring.pop.mass)
              .reduceMotion(ReduceMotion.System)}>
            <Animated.View style={[styles.bottomButtonWrap, stickyButtonStyle]}>
              <Svg width="100%" height={28} style={styles.bottomFade} pointerEvents="none">
                <Defs>
                  <LinearGradient id="kitchenBottomFade" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={theme.background} stopOpacity={0} />
                    <Stop offset="100%" stopColor={theme.background} stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width="100%" height={28} fill="url(#kitchenBottomFade)" />
              </Svg>
              <View style={[styles.bottomButtonInner, { backgroundColor: theme.background }]}>
                <Button variant="primary" size="md" fullWidth pill onPress={goToCreateRecipe}>
                  {t('recipes.createButton')}
                </Button>
              </View>
            </Animated.View>
          </Animated.View>
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: Layout.screenPadding,
    maxWidth: MaxContentWidth,
  },
  header: {
    gap: Spacing.half,
    paddingTop: Spacing.three + TopTabInset,
    paddingBottom: Layout.cardGap,
  },
  // Cancels `safeArea`'s own `paddingHorizontal` so the ScrollView spans its
  // full width — otherwise iOS draws the scroll indicator deep into the
  // content, over chips/text, instead of at the screen edge. `content`'s own
  // `paddingHorizontal` below restores every child's prior inset.
  scroll: {
    marginHorizontal: -Layout.screenPadding,
  },
  content: {
    gap: Layout.cardGap,
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: BottomTabInset + Spacing.six,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  boldText: {
    ...interFont(600),
  },
  planSection: {
    gap: Spacing.two,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  planStripRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  planPill: {
    flex: 1,
    minHeight: Layout.minTouch,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
    paddingVertical: Spacing.two,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomButtonWrap: {
    paddingBottom: BottomTabInset + Spacing.three,
  },
  bottomFade: {
    position: 'absolute',
    bottom: '100%',
    left: 0,
    right: 0,
  },
  bottomButtonInner: {
    paddingTop: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});

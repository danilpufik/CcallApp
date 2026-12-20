import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, SlideInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button, EnterStagger, PressableScale, ScreenGlow, Skeleton } from '@/components/ui';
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

function RowIcon({ name, tone }: { name: SymbolViewProps['name']; tone: 'fat' | 'carbs' | 'protein' | 'primary' }) {
  const theme = useTheme();
  const background = tone === 'primary' ? theme.primarySoft : theme[`${tone}Soft`];
  const color = tone === 'primary' ? theme.primary : theme[`on${tone.charAt(0).toUpperCase()}${tone.slice(1)}Soft` as 'onFatSoft' | 'onCarbsSoft' | 'onProteinSoft'];
  return (
    <View style={[styles.rowIcon, { backgroundColor: background }]}>
      <SymbolView name={name} size={22} tintColor={color} />
    </View>
  );
}

function PlanDayPill({
  date,
  label,
  calories,
  isToday,
  onPress,
}: {
  date: string;
  label: string;
  calories: number | null;
  isToday: boolean;
  onPress: () => void;
}) {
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
        // Today's pill always gets a solid 1.5pt primary border, whether or
        // not it has a plan — overrides the dashed/soft-fill border above.
        isToday && { borderWidth: 1.5, borderColor: theme.primary, borderStyle: 'solid' as const },
        pressed && styles.pressed,
      ]}>
      <ThemedText
        type="caption"
        themeColor={isToday ? 'primary' : hasPlan ? 'onPrimarySoft' : 'textSecondary'}
        style={isToday && styles.todayLabel}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}>
        {label}
      </ThemedText>
      <ThemedText type="small" themeColor={hasPlan ? 'onPrimarySoft' : 'textSecondary'} numeric numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {hasPlan ? calories : '+'}
      </ThemedText>
    </Pressable>
  );
}

function KitchenTile({
  icon,
  tone,
  title,
  status,
  onPress,
}: {
  icon: SymbolViewProps['name'];
  tone: 'fat' | 'carbs' | 'protein' | 'primary';
  title: string;
  status?: string;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={status ? `${title}. ${status}` : title}
      style={({ pressed }) => [styles.tile, { borderColor: theme.border }, pressed && styles.pressed]}>
      <RowIcon name={icon} tone={tone} />
      <ThemedText type="default" style={styles.tileTitle} numberOfLines={2}>
        {title}
      </ThemedText>
      {status ? (
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={3}>
          {status}
        </ThemedText>
      ) : null}
    </PressableScale>
  );
}

export default function KitchenScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();

  const { onScroll: onStickyScroll, style: stickyButtonStyle } = useStickyButtonMotion();

  const today = getLocalDateString();
  const weekStart = getWeekStart(today);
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

  const planStripDates = weekDates(weekStart);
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
              <Skeleton height={96} />
              <View style={styles.tilesGrid}>
                <Skeleton width="47%" height={140} />
                <Skeleton width="47%" height={140} />
                <Skeleton width="47%" height={140} />
                <Skeleton width="47%" height={140} />
              </View>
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
                      isToday={date === today}
                      onPress={() => router.push('/meal-plan')}
                    />
                  ))}
                </View>
              </EnterStagger>

              <EnterStagger index={1} style={styles.tilesGrid}>
                <KitchenTile
                  icon={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }}
                  tone="fat"
                  title={t('recipes.title')}
                  status={recipesCount > 0 ? t('kitchen.recipesCount', { count: recipesCount }) : t('kitchen.tileRecipesEmpty')}
                  onPress={() => router.push('/recipes')}
                />
                <KitchenTile
                  icon={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
                  tone="carbs"
                  title={t('shoppingList.title')}
                  onPress={() => router.push('/shopping-list')}
                />
                <KitchenTile
                  icon={{ ios: 'star', android: 'star', web: 'star' }}
                  tone="protein"
                  title={t('savedFoods.title')}
                  status={savedFoodsCount > 0 ? t('kitchen.savedFoodsCount', { count: savedFoodsCount }) : t('kitchen.tileSavedFoodsEmpty')}
                  onPress={() => router.push({ pathname: '/food-search', params: { tab: 'saved' } })}
                />
                <KitchenTile
                  icon={{ ios: 'square.stack', android: 'content_copy', web: 'content_copy' }}
                  tone="primary"
                  title={t('mealTemplates.title')}
                  status={mealTemplatesCount > 0 ? t('kitchen.mealTemplatesCount', { count: mealTemplatesCount }) : t('kitchen.tileTemplatesEmpty')}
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
    gap: Spacing.one,
  },
  planPill: {
    flex: 1,
    minHeight: Layout.minTouch,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
  todayLabel: {
    ...interFont(600),
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  tileTitle: {
    ...interFont(600),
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

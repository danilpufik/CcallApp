import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button, Card, ListRow, Skeleton } from '@/components/ui';
import { BottomTabInset, Layout, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useMealPlan } from '@/features/meal-plan/use-meal-plan';
import { getWeekStart } from '@/features/meal-plan/week';
import { startDraft } from '@/features/recipes/recipe-draft-store';
import { useRecipes } from '@/features/recipes/use-recipes';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateString } from '@/lib/date';

function RowIcon({ name }: { name: SymbolViewProps['name'] }) {
  const theme = useTheme();
  return (
    <View style={[styles.rowIcon, { backgroundColor: theme.primarySoft }]}>
      <SymbolView name={name} size={18} tintColor={theme.primary} />
    </View>
  );
}

function ChevronRight() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={theme.textSecondary} />;
}

export default function KitchenScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const weekStart = getWeekStart(getLocalDateString());
  const mealPlanQuery = useMealPlan(weekStart);
  const recipesQuery = useRecipes();
  const savedFoodsQuery = useSavedFoods();

  const isLoading = mealPlanQuery.isLoading || recipesQuery.isLoading || savedFoodsQuery.isLoading;
  const loadError = mealPlanQuery.error ?? recipesQuery.error ?? savedFoodsQuery.error;
  const isPausedWithoutData =
    (mealPlanQuery.fetchStatus === 'paused' && mealPlanQuery.data === undefined) ||
    (recipesQuery.fetchStatus === 'paused' && recipesQuery.data === undefined) ||
    (savedFoodsQuery.fetchStatus === 'paused' && savedFoodsQuery.data === undefined);

  const plannedCount = mealPlanQuery.data?.length ?? 0;
  const recipesCount = recipesQuery.data?.length ?? 0;
  const savedFoodsCount = savedFoodsQuery.data?.length ?? 0;

  function goToCreateRecipe() {
    startDraft(null);
    router.push('/recipe-edit');
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="title">{t('kitchen.title')}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('kitchen.subtitle')}
            </ThemedText>
          </View>

          {isLoading ? (
            <>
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
              <Card padded={false}>
                <ListRow
                  title={t('mealPlan.title')}
                  subtitle={plannedCount > 0 ? t('kitchen.plannedThisWeek', { count: plannedCount }) : t('kitchen.nothingPlanned')}
                  left={<RowIcon name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} />}
                  right={<ChevronRight />}
                  style={styles.row}
                  onPress={() => router.push('/meal-plan')}
                />
              </Card>

              <Card padded={false}>
                <ListRow
                  title={t('recipes.title')}
                  subtitle={recipesCount > 0 ? t('kitchen.recipesCount', { count: recipesCount }) : t('recipes.emptyList')}
                  left={<RowIcon name={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }} />}
                  right={<ChevronRight />}
                  style={styles.row}
                  onPress={() => router.push('/recipes')}
                />
              </Card>
              <Button variant="soft" fullWidth onPress={goToCreateRecipe}>
                {t('recipes.createButton')}
              </Button>

              <Card padded={false}>
                <ListRow
                  title={t('shoppingList.title')}
                  left={<RowIcon name={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }} />}
                  right={<ChevronRight />}
                  style={styles.row}
                  onPress={() => router.push('/shopping-list')}
                />
              </Card>

              <Card padded={false}>
                <ListRow
                  title={t('savedFoods.title')}
                  subtitle={savedFoodsCount > 0 ? t('kitchen.savedFoodsCount', { count: savedFoodsCount }) : t('savedFoods.emptyList')}
                  left={<RowIcon name={{ ios: 'star', android: 'star', web: 'star' }} />}
                  right={<ChevronRight />}
                  style={styles.row}
                  onPress={() => router.push({ pathname: '/food-search', params: { tab: 'saved' } })}
                />
              </Card>
            </>
          )}
        </ScrollView>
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
  content: {
    gap: Layout.cardGap,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

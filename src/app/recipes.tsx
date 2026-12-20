import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RecipeRow } from '@/components/food-search/recipe-row';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, DashedNote, ScreenGlow } from '@/components/ui';
import { Duration, staggerDelay } from '@/constants/motion';
import { Layout, Spacing } from '@/constants/theme';
import { startDraft } from '@/features/recipes/recipe-draft-store';
import type { Recipe } from '@/features/recipes/recipe-types';
import { useRecipes } from '@/features/recipes/use-recipes';
import { useListFirstReveal } from '@/hooks/use-list-first-reveal';
import { AppError } from '@/lib/app-error';

export default function RecipesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: recipes, isPending, error, fetchStatus } = useRecipes();

  function goToCreate() {
    startDraft(null);
    router.push('/recipe-edit');
  }

  function goToEdit(recipe: Recipe) {
    startDraft(recipe);
    router.push('/recipe-edit');
  }

  const recipeList = recipes ?? [];
  const reveal = useListFirstReveal(recipeList.length);
  const reduceMotion = useReducedMotion();

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <Stack.Screen options={{ title: t('recipes.title') }} />
        <CenteredColumn>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.headerButtons}>
              <Button variant="soft" onPress={goToCreate} style={styles.headerButton}>
                {t('recipes.createButton')}
              </Button>
              <Button variant="secondary" onPress={() => router.push('/meal-plan')} style={styles.headerButton}>
                {t('mealPlan.weekPlanButton')}
              </Button>
            </View>

            {isPending && fetchStatus === 'paused' ? (
              // Offline with nothing cached: the query is paused, not loading —
              // don't show an endless spinner (same pattern as the other screens).
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('offline.noCachedData')}
              </ThemedText>
            ) : isPending ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('common.loading')}
              </ThemedText>
            ) : error ? (
              <ThemedText type="small" themeColor="danger" style={styles.centerText}>
                {error instanceof AppError ? t(error.i18nKey) : t('common.loadError')}
              </ThemedText>
            ) : recipeList.length === 0 ? (
              <DashedNote label={t('recipes.emptyList')} />
            ) : (
              <View>
                {recipeList.map((recipe, index) => (
                  <Animated.View
                    key={recipe.id}
                    entering={reveal ? FadeInDown.duration(Duration.slow).delay(staggerDelay(index, reduceMotion)).reduceMotion(ReduceMotion.System) : undefined}>
                    <RecipeRow recipe={recipe} onPress={goToEdit} divider={index < recipeList.length - 1} />
                  </Animated.View>
                ))}
              </View>
            )}
          </ScrollView>
        </CenteredColumn>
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
  headerButtons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  headerButton: {
    flex: 1,
  },
  centerText: {
    textAlign: 'center',
  },
});

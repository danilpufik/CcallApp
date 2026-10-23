import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RecipeRow } from '@/components/food-search/recipe-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { startDraft } from '@/features/recipes/recipe-draft-store';
import type { Recipe } from '@/features/recipes/recipe-types';
import { useRecipes } from '@/features/recipes/use-recipes';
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: t('recipes.title') }} />
      <View style={styles.content}>
        <View style={styles.headerButtons}>
          <Pressable onPress={goToCreate} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
            <ThemedView type="backgroundSelected" style={styles.createButton}>
              <ThemedText type="smallBold">{t('recipes.createButton')}</ThemedText>
            </ThemedView>
          </Pressable>
          <Pressable
            onPress={() => router.push('/meal-plan')}
            style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
            <ThemedView type="backgroundElement" style={styles.createButton}>
              <ThemedText type="smallBold">{t('mealPlan.weekPlanButton')}</ThemedText>
            </ThemedView>
          </Pressable>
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
          <ThemedText type="small" style={styles.error}>
            {error instanceof AppError ? t(error.i18nKey) : t('common.loadError')}
          </ThemedText>
        ) : (
          <FlatList
            data={recipes ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('recipes.emptyList')}
              </ThemedText>
            }
            renderItem={({ item }) => <RecipeRow recipe={item} onPress={goToEdit} />}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  headerButton: {
    flex: 1,
  },
  createButton: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  list: {
    gap: Spacing.two,
    flexGrow: 1,
  },
  centerText: {
    textAlign: 'center',
  },
  error: {
    color: '#E5484D',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

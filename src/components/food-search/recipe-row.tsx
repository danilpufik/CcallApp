import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import type { Recipe } from '@/features/recipes/recipe-types';

type RecipeRowProps = {
  recipe: Recipe;
  onPress: (recipe: Recipe) => void;
};

export function RecipeRow({ recipe, onPress }: RecipeRowProps) {
  const { t } = useTranslation();
  const caloriesPerServing = Math.round(perServing(recipeTotals(recipe.ingredients), recipe.servings).calories);

  return (
    <Pressable onPress={() => onPress(recipe)} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type="backgroundElement" style={styles.row}>
        <View style={styles.info}>
          <ThemedText type="smallBold">{recipe.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('recipes.caloriesPerServing', { value: caloriesPerServing })} ·{' '}
            {t('recipes.ingredientsCount', { count: recipe.ingredients.length })}
          </ThemedText>
        </View>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.half,
  },
  info: {
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { ListRow } from '@/components/ui';
import { Layout } from '@/constants/theme';
import { perServing, recipeTotals } from '@/features/recipes/recipe-nutrition';
import type { Recipe } from '@/features/recipes/recipe-types';

type RecipeRowProps = {
  recipe: Recipe;
  onPress: (recipe: Recipe) => void;
  divider?: boolean;
};

export function RecipeRow({ recipe, onPress, divider = false }: RecipeRowProps) {
  const { t } = useTranslation();
  const caloriesPerServing = Math.round(perServing(recipeTotals(recipe.ingredients), recipe.servings).calories);

  return (
    <ListRow
      title={recipe.name}
      subtitle={`${t('recipes.caloriesPerServing', { value: caloriesPerServing })} · ${t('recipes.ingredientsCount', { count: recipe.ingredients.length })}`}
      onPress={() => onPress(recipe)}
      divider={divider}
      style={styles.row}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Layout.cardPadding,
  },
});

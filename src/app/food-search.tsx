import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LocalFoodResultRow } from '@/components/food-search/local-food-result-row';
import { ProductResultRow } from '@/components/food-search/product-result-row';
import { RecentFoodRow } from '@/components/food-search/recent-food-row';
import { RecipeRow } from '@/components/food-search/recipe-row';
import { SavedFoodRow } from '@/components/food-search/saved-food-row';
import { SearchField } from '@/components/form/search-field';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, Chip, DashedNote, PillTabs, ScreenGlow, SectionHeader, useConfirmDialog } from '@/components/ui';
import { Duration, staggerDelay } from '@/constants/motion';
import { Layout, Radius, Spacing } from '@/constants/theme';
import { defaultMealTypeForHour } from '@/features/food-log/default-meal';
import { getMealTypeOptions, parseMealTypeParam } from '@/features/food-log/meal-types';
import type { FoodLog, MealType } from '@/features/food-log/use-today-food-logs';
import { useRecentFoods } from '@/features/food-log/use-recent-foods';
import { useProductSearch } from '@/features/food-search/use-product-search';
import { localFoodDisplayName, searchLocalFoods } from '@/features/local-foods/local-food-search';
import type { LocalFood } from '@/features/local-foods/ukrainian-foods';
import { startDraft } from '@/features/recipes/recipe-draft-store';
import { perServing, portionForLog, recipeTotals } from '@/features/recipes/recipe-nutrition';
import type { Recipe } from '@/features/recipes/recipe-types';
import { useRecipes } from '@/features/recipes/use-recipes';
import { canSaveToMyFoods, findSavedFoodMatch, roundTo1 } from '@/features/saved-foods/saved-food-match';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import type { SavedFood } from '@/features/saved-foods/use-saved-foods';
import { useListFirstReveal } from '@/hooks/use-list-first-reveal';
import { useTheme } from '@/hooks/use-theme';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { useIsOnline } from '@/lib/network';
import type { OffProduct } from '@/lib/open-food-facts';

type ListTab = 'search' | 'saved' | 'recipes';

export default function FoodSearchScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const params = useLocalSearchParams<{ date?: string; pick?: string; mealType?: string; tab?: string }>();
  const date = params.date ?? getLocalDateString();
  // 'ingredient' pick mode is entered only from recipe-edit.tsx's "Add
  // ingredient" button — selecting anything here then routes to
  // recipe-ingredient.tsx instead of add-food-log, and the barcode scanner
  // (which has no matching pick-mode support) is hidden rather than extended,
  // see the report for why this was the simpler of the two options.
  const isPickingIngredient = params.pick === 'ingredient';
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);
  const [mealType, setMealType] = useState<MealType>(() =>
    parseMealTypeParam(params.mealType, defaultMealTypeForHour(new Date().getHours()))
  );
  const [query, setQuery] = useState('');
  const [listTab, setListTab] = useState<ListTab>(() => (params.tab === 'saved' ? 'saved' : 'search'));
  const [pickError, setPickError] = useState<string | null>(null);
  const { data: results, isLoading, error, isFetching } = useProductSearch(query);
  const recentFoodsQuery = useRecentFoods();
  const { data: savedFoods, addSavedFood, deleteSavedFood } = useSavedFoods();
  const { data: recipes } = useRecipes();
  const isOnline = useIsOnline();
  const { confirm } = useConfirmDialog();

  const LIST_TAB_OPTIONS: { value: ListTab; label: string }[] = isPickingIngredient
    ? [
        { value: 'search', label: t('foodSearch.tabSearch') },
        { value: 'saved', label: t('savedFoods.title') },
      ]
    : [
        { value: 'search', label: t('foodSearch.tabSearch') },
        { value: 'saved', label: t('savedFoods.title') },
        { value: 'recipes', label: t('recipes.tabLabel') },
      ];

  function goToManualEntry() {
    if (isPickingIngredient) {
      router.push({ pathname: '/recipe-ingredient', params: { source: 'manual' } });
      return;
    }
    router.replace({ pathname: '/add-food-log', params: { date, mealType } });
  }

  function goToCustomFood() {
    router.push('/custom-food');
  }

  function goToCreateRecipe() {
    startDraft(null);
    router.push('/recipe-edit');
  }

  function handleSelectProduct(product: OffProduct) {
    if (isPickingIngredient) {
      if (
        !canSaveToMyFoods({
          calories: product.caloriesPer100g,
          protein: product.proteinPer100g,
          carbs: product.carbsPer100g,
          fat: product.fatPer100g,
        })
      ) {
        setPickError(t('recipes.ingredientIncompleteData'));
        return;
      }
      setPickError(null);
      router.push({
        pathname: '/recipe-ingredient',
        params: {
          source: 'product',
          name: product.name,
          caloriesPer100g: String(product.caloriesPer100g),
          proteinPer100g: String(product.proteinPer100g),
          carbsPer100g: String(product.carbsPer100g),
          fatPer100g: String(product.fatPer100g),
        },
      });
      return;
    }
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
        mealType,
        name: product.name,
        ...(product.brand ? { brand: product.brand } : {}),
        ...(product.barcode ? { barcode: product.barcode } : {}),
        ...(product.caloriesPer100g !== null ? { caloriesPer100g: String(product.caloriesPer100g) } : {}),
        ...(product.proteinPer100g !== null ? { proteinPer100g: String(product.proteinPer100g) } : {}),
        ...(product.carbsPer100g !== null ? { carbsPer100g: String(product.carbsPer100g) } : {}),
        ...(product.fatPer100g !== null ? { fatPer100g: String(product.fatPer100g) } : {}),
      },
    });
  }

  function handleSelectRecent(entry: FoodLog) {
    if (isPickingIngredient) {
      router.push({
        pathname: '/recipe-ingredient',
        params: {
          source: 'recent',
          name: entry.name,
          calories: String(entry.calories),
          protein: String(entry.protein_g),
          carbs: String(entry.carbs_g),
          fat: String(entry.fat_g),
        },
      });
      return;
    }
    // Repeats the same portion as-is (no per100g params, so add-food-log.tsx
    // won't show the quantity field), but the currently selected meal-type
    // chip OVERRIDES whatever meal this entry was originally logged under.
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
        mealType,
        name: entry.name,
        calories: String(entry.calories),
        protein: String(entry.protein_g),
        carbs: String(entry.carbs_g),
        fat: String(entry.fat_g),
      },
    });
  }

  function handleSelectSaved(food: SavedFood) {
    if (isPickingIngredient) {
      router.push({
        pathname: '/recipe-ingredient',
        params: {
          source: 'saved',
          name: food.name,
          caloriesPer100g: String(food.calories_per_100g),
          proteinPer100g: String(food.protein_per_100g),
          carbsPer100g: String(food.carbs_per_100g),
          fatPer100g: String(food.fat_per_100g),
        },
      });
      return;
    }
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
        mealType,
        name: food.name,
        ...(food.brand ? { brand: food.brand } : {}),
        ...(food.barcode ? { barcode: food.barcode } : {}),
        caloriesPer100g: String(food.calories_per_100g),
        proteinPer100g: String(food.protein_per_100g),
        carbsPer100g: String(food.carbs_per_100g),
        fatPer100g: String(food.fat_per_100g),
      },
    });
  }

  function handleSelectLocalFood(food: LocalFood) {
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
        mealType,
        name: localFoodDisplayName(food, i18n.language),
        caloriesPer100g: String(food.caloriesPer100g),
        proteinPer100g: String(food.proteinPer100g),
        carbsPer100g: String(food.carbsPer100g),
        fatPer100g: String(food.fatPer100g),
        quantityG: String(food.defaultPortionG),
      },
    });
  }

  function handleSelectRecipe(recipe: Recipe) {
    // Always exactly 1 portion here — same "no per100g, no quantity field"
    // idiom as a recent-food tap (see handleSelectRecent); adjusting the
    // portion count for a recipe happens on recipe-edit.tsx's own "Add to
    // log" flow instead, before it ever reaches add-food-log.
    const onePortion = portionForLog(perServing(recipeTotals(recipe.ingredients), recipe.servings), 1);
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
        mealType,
        name: recipe.name,
        calories: String(onePortion.calories),
        protein: String(onePortion.protein),
        carbs: String(onePortion.carbs),
        fat: String(onePortion.fat),
      },
    });
  }

  function handleRemoveSaved(food: SavedFood) {
    deleteSavedFood.mutate(food.id);
  }

  function handleEditSaved(food: SavedFood) {
    router.push({
      pathname: '/custom-food',
      params: {
        id: food.id,
        name: food.name,
        caloriesPer100g: String(food.calories_per_100g),
        proteinPer100g: String(food.protein_per_100g),
        carbsPer100g: String(food.carbs_per_100g),
        fatPer100g: String(food.fat_per_100g),
      },
    });
  }

  // Quick "save to My foods" directly from a search result row — the only
  // way to do this before was opening add-food-log.tsx first. Only possible
  // when OFF actually returned a complete per-100g breakdown (same rule
  // add-food-log.tsx's own star button follows); products missing any of
  // the four never show a star at all (isSavableProduct below).
  function productPer100g(product: OffProduct) {
    return {
      calories: product.caloriesPer100g,
      protein: product.proteinPer100g,
      carbs: product.carbsPer100g,
      fat: product.fatPer100g,
    };
  }

  function isSavableProduct(product: OffProduct): boolean {
    return canSaveToMyFoods(productPer100g(product));
  }

  function isProductSaved(product: OffProduct): boolean {
    return findSavedFoodMatch(savedFoods ?? [], product.barcode, product.name, productPer100g(product)) !== null;
  }

  function handleToggleSaveProduct(product: OffProduct) {
    const per100g = productPer100g(product);
    if (!canSaveToMyFoods(per100g) || per100g.calories === null || per100g.protein === null || per100g.carbs === null || per100g.fat === null) {
      return;
    }
    const match = findSavedFoodMatch(savedFoods ?? [], product.barcode, product.name, per100g);
    if (match) {
      confirm({
        title: t('confirm.deleteTitle', { name: product.name }),
        message: t('confirm.deleteMessage'),
        confirmLabel: t('common.delete'),
        onConfirm: () => deleteSavedFood.mutate(match.id),
      });
      return;
    }
    addSavedFood.mutate({
      name: product.name,
      brand: product.brand,
      barcode: product.barcode,
      calories_per_100g: roundTo1(per100g.calories),
      protein_per_100g: roundTo1(per100g.protein),
      carbs_per_100g: roundTo1(per100g.carbs),
      fat_per_100g: roundTo1(per100g.fat),
      is_custom: false,
    });
  }

  const trimmedQuery = query.trim();
  const showIdle = trimmedQuery.length < 2;
  const recents = recentFoodsQuery.data ?? [];
  // Offline/built-in, instant, independent of OFF's network state — shown
  // regardless of whether the OFF search below is loading/offline/errored.
  const localFoodMatches = isPickingIngredient ? [] : searchLocalFoods(trimmedQuery, i18n.language);
  const revealLocalMatches = useListFirstReveal(localFoodMatches.length);
  const revealProductResults = useListFirstReveal(results?.length ?? 0);
  const reduceMotion = useReducedMotion();
  // "Nothing found" only when neither OFF nor the local catalogue matched.
  const showEmpty = !showIdle && !isFetching && !error && (results?.length ?? 0) === 0 && localFoodMatches.length === 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenGlow />
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        {!isPickingIngredient ? (
          <View style={styles.chipRow}>
            {mealTypeOptions.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                tone="soft"
                selected={option.value === mealType}
                onPress={() => setMealType(option.value)}
              />
            ))}
          </View>
        ) : null}

        <PillTabs options={LIST_TAB_OPTIONS} value={listTab} onChange={setListTab} />

        {listTab === 'search' ? (
          <View style={styles.tabContent}>
            <View style={styles.searchRow}>
              <View style={styles.searchField}>
                <SearchField
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('foodSearch.productNameLabel')}
                  accessibilityLabel={t('foodSearch.productNameLabel')}
                />
              </View>
              {!isPickingIngredient ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/barcode-scanner', params: { date } })}
                  accessibilityRole="button"
                  accessibilityLabel={t('foodSearch.scanBarcode')}
                  style={({ pressed }) => [
                    styles.scanButton,
                    { backgroundColor: theme.primary },
                    pressed && styles.pressed,
                  ]}>
                  <SymbolView
                    name={{ ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' }}
                    size={20}
                    tintColor={theme.onPrimary}
                  />
                </Pressable>
              ) : null}
            </View>

            {pickError ? (
              <ThemedText type="small" themeColor="danger">
                {pickError}
              </ThemedText>
            ) : null}

            {!showIdle && localFoodMatches.length > 0 ? (
              <View style={styles.listSection}>
                <SectionHeader title={t('localFoods.sectionTitle')} />
                <View>
                  {localFoodMatches.map((food, index) => (
                    <Animated.View
                      key={food.id}
                      entering={
                        revealLocalMatches
                          ? FadeInDown.duration(Duration.base).delay(staggerDelay(index, reduceMotion)).reduceMotion(ReduceMotion.System)
                          : undefined
                      }>
                      <LocalFoodResultRow food={food} onPress={handleSelectLocalFood} divider={index < localFoodMatches.length - 1} />
                    </Animated.View>
                  ))}
                </View>
              </View>
            ) : null}

            {showIdle ? (
              <View style={styles.listSection}>
                <SectionHeader title={t('recentFoods.title')} />
                {recents.length > 0 ? (
                  <View>
                    {recents.map((item, index) => (
                      <RecentFoodRow key={item.id} entry={item} onPress={handleSelectRecent} divider={index < recents.length - 1} />
                    ))}
                  </View>
                ) : (
                  <DashedNote label={t('recentFoods.emptyList')} />
                )}
              </View>
            ) : !isOnline ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('offline.searchRequiresInternet')}
              </ThemedText>
            ) : isLoading ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('foodSearch.searching')}
              </ThemedText>
            ) : error ? (
              <ThemedText type="small" themeColor="danger" style={styles.centerText}>
                {error instanceof AppError ? t(error.i18nKey) : t('foodSearch.searchFailed')}
              </ThemedText>
            ) : showEmpty ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                {t('foodSearch.empty')}
              </ThemedText>
            ) : (
              <View style={styles.listSection}>
                <View>
                  {(results ?? []).map((item, index) => (
                    <Animated.View
                      key={item.barcode || item.name}
                      entering={
                        revealProductResults
                          ? FadeInDown.duration(Duration.base).delay(staggerDelay(index, reduceMotion)).reduceMotion(ReduceMotion.System)
                          : undefined
                      }>
                      <ProductResultRow
                        product={item}
                        onPress={handleSelectProduct}
                        isSaved={isSavableProduct(item) ? isProductSaved(item) : null}
                        onToggleSave={() => handleToggleSaveProduct(item)}
                        divider={index < (results ?? []).length - 1}
                      />
                    </Animated.View>
                  ))}
                </View>
                <ThemedText type="caption" themeColor="textSecondary" style={styles.centerText}>
                  {t('foodSearch.dataSource')}
                </ThemedText>
              </View>
            )}
          </View>
        ) : listTab === 'saved' ? (
          <View style={styles.tabContent}>
            <Button variant="soft" fullWidth onPress={goToCustomFood}>
              {t('savedFoods.createTitle')}
            </Button>
            {(savedFoods ?? []).length > 0 ? (
              <View>
                {(savedFoods ?? []).map((food, index) => (
                  <SavedFoodRow
                    key={food.id}
                    food={food}
                    onPress={handleSelectSaved}
                    onEdit={handleEditSaved}
                    onRemove={handleRemoveSaved}
                    divider={index < (savedFoods ?? []).length - 1}
                  />
                ))}
              </View>
            ) : (
              <DashedNote label={t('savedFoods.emptyList')} />
            )}
          </View>
        ) : (
          <View style={styles.tabContent}>
            <Button variant="soft" fullWidth onPress={goToCreateRecipe}>
              {t('recipes.createButton')}
            </Button>
            {(recipes ?? []).length > 0 ? (
              // `RecipeRow` carries its own horizontal padding (it's shared
              // with recipes.tsx, which still wraps it in a zero-padded
              // Card) — cancel it back out here so it sits flush with this
              // screen's other, Card-less rows instead of double-indenting.
              <View style={styles.recipeRowList}>
                {(recipes ?? []).map((recipe, index) => (
                  <RecipeRow key={recipe.id} recipe={recipe} onPress={handleSelectRecipe} divider={index < (recipes ?? []).length - 1} />
                ))}
              </View>
            ) : (
              <DashedNote label={t('recipes.emptyList')} />
            )}
          </View>
        )}

        <Button variant="secondary" fullWidth onPress={goToManualEntry}>
          {t('foodSearch.manualEntry')}
        </Button>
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  recipeRowList: {
    marginHorizontal: -Layout.cardPadding,
  },
  tabContent: {
    gap: Layout.cardGap,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  searchField: {
    flex: 1,
  },
  scanButton: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listSection: {
    gap: Spacing.two,
  },
  centerText: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

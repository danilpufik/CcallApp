import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ProductResultRow } from '@/components/food-search/product-result-row';
import { RecentFoodRow } from '@/components/food-search/recent-food-row';
import { SavedFoodRow } from '@/components/food-search/saved-food-row';
import { SegmentedControl } from '@/components/form/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import type { FoodLog } from '@/features/food-log/use-today-food-logs';
import { useRecentFoods } from '@/features/food-log/use-recent-foods';
import { useProductSearch } from '@/features/food-search/use-product-search';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import type { SavedFood } from '@/features/saved-foods/use-saved-foods';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { useIsOnline } from '@/lib/network';
import type { OffProduct } from '@/lib/open-food-facts';

type ListTab = 'recent' | 'saved';

export default function FoodSearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date ?? getLocalDateString();
  const [query, setQuery] = useState('');
  const [listTab, setListTab] = useState<ListTab>('recent');
  const { data: results, isLoading, error, isFetching } = useProductSearch(query);
  const recentFoodsQuery = useRecentFoods();
  const { data: savedFoods, deleteSavedFood } = useSavedFoods();
  const isOnline = useIsOnline();

  const LIST_TAB_OPTIONS: { value: ListTab; label: string }[] = [
    { value: 'recent', label: t('recentFoods.title') },
    { value: 'saved', label: t('savedFoods.title') },
  ];

  function goToManualEntry() {
    router.replace({ pathname: '/add-food-log', params: { date } });
  }

  function goToCustomFood() {
    router.push('/custom-food');
  }

  function handleSelectProduct(product: OffProduct) {
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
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
    // Repeats the same portion as-is: no per100g params, so add-food-log.tsx
    // won't show the quantity field (there's nothing to scale from).
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
        name: entry.name,
        mealType: entry.meal_type,
        calories: String(entry.calories),
        protein: String(entry.protein_g),
        carbs: String(entry.carbs_g),
        fat: String(entry.fat_g),
      },
    });
  }

  function handleSelectSaved(food: SavedFood) {
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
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

  const trimmedQuery = query.trim();
  const showIdle = trimmedQuery.length < 2;
  const showEmpty = !showIdle && !isFetching && !error && (results?.length ?? 0) === 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <AuthField
          label={t('foodSearch.productNameLabel')}
          value={query}
          onChangeText={setQuery}
          placeholder={t('foodSearch.productNamePlaceholder')}
          autoCapitalize="sentences"
        />

        <Pressable
          onPress={() => router.push({ pathname: '/barcode-scanner', params: { date } })}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundElement" style={styles.scanButton}>
            <ThemedText type="smallBold">{t('foodSearch.scanBarcode')}</ThemedText>
          </ThemedView>
        </Pressable>

        {showIdle ? (
          <View style={styles.idleSection}>
            <SegmentedControl options={LIST_TAB_OPTIONS} value={listTab} onChange={setListTab} />

            {listTab === 'recent' ? (
              <FlatList
                data={recentFoodsQuery.data ?? []}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.list}
                ListEmptyComponent={
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                    {t('recentFoods.emptyList')}
                  </ThemedText>
                }
                renderItem={({ item }) => <RecentFoodRow entry={item} onPress={handleSelectRecent} />}
              />
            ) : (
              <FlatList
                data={savedFoods ?? []}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.list}
                ListHeaderComponent={
                  <Pressable onPress={goToCustomFood} style={({ pressed }) => pressed && styles.pressed}>
                    <ThemedView type="backgroundSelected" style={styles.createButton}>
                      <ThemedText type="smallBold">{t('savedFoods.createTitle')}</ThemedText>
                    </ThemedView>
                  </Pressable>
                }
                ListEmptyComponent={
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                    {t('savedFoods.emptyList')}
                  </ThemedText>
                }
                renderItem={({ item }) => (
                  <SavedFoodRow food={item} onPress={handleSelectSaved} onEdit={handleEditSaved} onRemove={handleRemoveSaved} />
                )}
              />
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
          <ThemedText type="small" style={styles.error}>
            {error instanceof AppError ? t(error.i18nKey) : t('foodSearch.searchFailed')}
          </ThemedText>
        ) : showEmpty ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            {t('foodSearch.empty')}
          </ThemedText>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => item.barcode || item.name}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => <ProductResultRow product={item} onPress={handleSelectProduct} />}
          />
        )}

        <Pressable onPress={goToManualEntry} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedText type="linkPrimary" style={styles.centerText}>
            {t('foodSearch.manualEntry')}
          </ThemedText>
        </Pressable>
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
  scanButton: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  idleSection: {
    flex: 1,
    gap: Spacing.three,
  },
  createButton: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    marginBottom: Spacing.two,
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

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ProductResultRow } from '@/components/food-search/product-result-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useProductSearch } from '@/features/food-search/use-product-search';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { useIsOnline } from '@/lib/network';
import type { OffProduct } from '@/lib/open-food-facts';

export default function FoodSearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date ?? getLocalDateString();
  const [query, setQuery] = useState('');
  const { data: results, isLoading, error, isFetching } = useProductSearch(query);
  const isOnline = useIsOnline();

  function goToManualEntry() {
    router.replace({ pathname: '/add-food-log', params: { date } });
  }

  function handleSelectProduct(product: OffProduct) {
    router.replace({
      pathname: '/add-food-log',
      params: {
        date,
        name: product.name,
        ...(product.caloriesPer100g !== null ? { caloriesPer100g: String(product.caloriesPer100g) } : {}),
        ...(product.proteinPer100g !== null ? { proteinPer100g: String(product.proteinPer100g) } : {}),
        ...(product.carbsPer100g !== null ? { carbsPer100g: String(product.carbsPer100g) } : {}),
        ...(product.fatPer100g !== null ? { fatPer100g: String(product.fatPer100g) } : {}),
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

        {!isOnline ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            {t('offline.searchRequiresInternet')}
          </ThemedText>
        ) : showIdle ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            {t('foodSearch.idleHint')}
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
  list: {
    gap: Spacing.two,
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

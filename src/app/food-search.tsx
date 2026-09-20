import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ProductResultRow } from '@/components/food-search/product-result-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useProductSearch } from '@/features/food-search/use-product-search';
import type { OffProduct } from '@/lib/open-food-facts';

export default function FoodSearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const { data: results, isLoading, error, isFetching } = useProductSearch(query);

  function goToManualEntry() {
    router.replace('/add-food-log');
  }

  function handleSelectProduct(product: OffProduct) {
    router.replace({
      pathname: '/add-food-log',
      params: {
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
          label="Назва продукту"
          value={query}
          onChangeText={setQuery}
          placeholder="Напр. Кефір"
          autoCapitalize="sentences"
        />

        <Pressable onPress={() => router.push('/barcode-scanner')} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundElement" style={styles.scanButton}>
            <ThemedText type="smallBold">Сканувати штрихкод</ThemedText>
          </ThemedView>
        </Pressable>

        {showIdle ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            Введіть назву продукту (мінімум 2 символи).
          </ThemedText>
        ) : isLoading ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            Пошук...
          </ThemedText>
        ) : error ? (
          <ThemedText type="small" style={styles.error}>
            {error instanceof Error ? error.message : 'Не вдалося виконати пошук. Перевірте з’єднання.'}
          </ThemedText>
        ) : showEmpty ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            Нічого не знайдено.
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
            Ввести вручну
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

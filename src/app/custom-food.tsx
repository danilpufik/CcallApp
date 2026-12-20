import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, ScreenFadeIn, ScreenGlow, useConfirmDialog } from '@/components/ui';
import { Layout } from '@/constants/theme';
import { isValidFoodName, parseCaloriesPer100g, parseMacroPer100g } from '@/features/saved-foods/custom-food-form';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { AppError } from '@/lib/app-error';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';
import { asString, parseParamNumber } from '@/lib/parsers';

function textFor(value: number | null): string {
  return value !== null ? String(value) : '';
}

export default function CustomFoodScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const isOnline = useIsOnline();
  const { addSavedFood, updateSavedFood, deleteSavedFood } = useSavedFoods();
  const { confirm } = useConfirmDialog();

  const params = useLocalSearchParams<{
    id?: string;
    name?: string;
    caloriesPer100g?: string;
    proteinPer100g?: string;
    carbsPer100g?: string;
    fatPer100g?: string;
  }>();

  const editingId = asString(params.id) ?? null;
  const isEditing = editingId !== null;

  const [name, setName] = useState(() => asString(params.name) ?? '');
  const [caloriesText, setCaloriesText] = useState(() => textFor(parseParamNumber(params.caloriesPer100g)));
  const [proteinText, setProteinText] = useState(() => textFor(parseParamNumber(params.proteinPer100g)));
  const [carbsText, setCarbsText] = useState(() => textFor(parseParamNumber(params.carbsPer100g)));
  const [fatText, setFatText] = useState(() => textFor(parseParamNumber(params.fatPer100g)));
  const [deleting, setDeleting] = useState(false);

  const isNameValid = isValidFoodName(name);
  const calories = parseCaloriesPer100g(caloriesText);
  const protein = parseMacroPer100g(proteinText);
  const carbs = parseMacroPer100g(carbsText);
  const fat = parseMacroPer100g(fatText);
  const isValid = isNameValid && calories !== null && protein !== null && carbs !== null && fat !== null;

  const activeMutation = isEditing ? updateSavedFood : addSavedFood;

  function handleSubmit() {
    if (!isValid || calories === null || protein === null || carbs === null || fat === null) {
      return;
    }
    if (isEditing && editingId) {
      updateSavedFood.mutate(
        {
          id: editingId,
          name: name.trim(),
          calories_per_100g: calories,
          protein_per_100g: protein,
          carbs_per_100g: carbs,
          fat_per_100g: fat,
        },
        isOnline ? { onSuccess: () => goBackOr(router) } : undefined
      );
    } else {
      addSavedFood.mutate(
        {
          name: name.trim(),
          brand: null,
          barcode: null,
          calories_per_100g: calories,
          protein_per_100g: protein,
          carbs_per_100g: carbs,
          fat_per_100g: fat,
          is_custom: true,
        },
        isOnline ? { onSuccess: () => goBackOr(router) } : undefined
      );
    }
    if (!isOnline) {
      // Queued (see saved-food-mutations.ts): the optimistic update already
      // landed, there's no server round-trip to wait for right now.
      goBackOr(router);
    }
  }

  function performDelete() {
    if (!editingId) {
      return;
    }
    setDeleting(true);
    deleteSavedFood.mutate(
      editingId,
      isOnline ? { onSuccess: () => goBackOr(router), onError: () => setDeleting(false) } : undefined
    );
    if (!isOnline) {
      goBackOr(router);
    }
  }

  function handleDeletePress() {
    confirm({
      title: t('confirm.deleteTitle', { name: name.trim() }),
      message: t('confirm.deleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: performDelete,
    });
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: isEditing ? t('savedFoods.editTitle') : t('savedFoods.createTitle') }} />
      <ScreenFadeIn>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <AuthField
          label={t('addFoodLog.nameLabel')}
          value={name}
          onChangeText={setName}
          autoCapitalize="sentences"
          error={name.length === 0 ? undefined : !isNameValid ? t('addFoodLog.nameError') : undefined}
        />

        <View style={styles.nutritionCard}>
          <NumberField
            label={t('savedFoods.caloriesPer100gLabel')}
            value={caloriesText}
            onChangeText={setCaloriesText}
            suffix={t('common.kcal')}
            error={caloriesText.length > 0 && calories === null ? t('savedFoods.caloriesError') : undefined}
          />
          <NumberField
            label={t('savedFoods.proteinPer100gLabel')}
            value={proteinText}
            onChangeText={setProteinText}
            suffix={t('common.grams')}
            error={proteinText.length > 0 && protein === null ? t('savedFoods.macroError') : undefined}
          />
          <NumberField
            label={t('savedFoods.carbsPer100gLabel')}
            value={carbsText}
            onChangeText={setCarbsText}
            suffix={t('common.grams')}
            error={carbsText.length > 0 && carbs === null ? t('savedFoods.macroError') : undefined}
          />
          <NumberField
            label={t('savedFoods.fatPer100gLabel')}
            value={fatText}
            onChangeText={setFatText}
            suffix={t('common.grams')}
            error={fatText.length > 0 && fat === null ? t('savedFoods.macroError') : undefined}
          />
        </View>

        {activeMutation.error ? (
          <ThemedText type="small" themeColor="danger">
            {activeMutation.error instanceof AppError
              ? t(activeMutation.error.i18nKey)
              : activeMutation.error instanceof Error
                ? activeMutation.error.message
                : t('common.genericError')}
          </ThemedText>
        ) : null}

        <Button variant="primary" size="md" fullWidth disabled={!isValid} loading={activeMutation.isPending} onPress={handleSubmit}>
          {isEditing ? t('settings.saveChanges') : t('addFoodLog.addButton')}
        </Button>

        {isEditing ? (
          <Button variant="danger" fullWidth disabled={deleting} onPress={handleDeletePress}>
            {deleting ? '...' : t('common.delete')}
          </Button>
        ) : null}
      </ScrollView>
      </CenteredColumn>
      </ScreenFadeIn>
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
  nutritionCard: {
    gap: Layout.cardGap,
  },
});

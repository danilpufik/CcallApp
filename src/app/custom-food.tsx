import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { isValidFoodName, parseCaloriesPer100g, parseMacroPer100g } from '@/features/saved-foods/custom-food-form';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { useConfirmAction } from '@/hooks/use-confirm-action';
import { AppError } from '@/lib/app-error';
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
        isOnline ? { onSuccess: () => router.back() } : undefined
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
        isOnline ? { onSuccess: () => router.back() } : undefined
      );
    }
    if (!isOnline) {
      // Queued (see saved-food-mutations.ts): the optimistic update already
      // landed, there's no server round-trip to wait for right now.
      router.back();
    }
  }

  function performDelete() {
    if (!editingId) {
      return;
    }
    setDeleting(true);
    deleteSavedFood.mutate(editingId, isOnline ? { onSuccess: () => router.back() } : undefined);
    if (!isOnline) {
      router.back();
    }
  }

  // Alert.alert is a no-op on web (confirmed in react-native-web's source —
  // see use-confirm-action.ts) and this screen needs to work on web too, so
  // deletion is confirmed with the same timed two-step tap used elsewhere
  // instead of a native-only dialog.
  const { armed: deleteArmed, press: handleDeletePress } = useConfirmAction(performDelete);

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: isEditing ? t('savedFoods.editTitle') : t('savedFoods.createTitle') }} />
      <ScrollView contentContainerStyle={styles.content}>
        <AuthField
          label={t('addFoodLog.nameLabel')}
          value={name}
          onChangeText={setName}
          placeholder={t('addFoodLog.namePlaceholder')}
          autoCapitalize="sentences"
          error={name.length === 0 ? undefined : !isNameValid ? t('addFoodLog.nameError') : undefined}
        />

        <NumberField
          label={t('savedFoods.caloriesPer100gLabel')}
          value={caloriesText}
          onChangeText={setCaloriesText}
          placeholder="0"
          suffix={t('common.kcal')}
          error={caloriesText.length > 0 && calories === null ? t('savedFoods.caloriesError') : undefined}
        />
        <NumberField
          label={t('savedFoods.proteinPer100gLabel')}
          value={proteinText}
          onChangeText={setProteinText}
          placeholder="0"
          suffix={t('common.grams')}
          error={proteinText.length > 0 && protein === null ? t('savedFoods.macroError') : undefined}
        />
        <NumberField
          label={t('savedFoods.carbsPer100gLabel')}
          value={carbsText}
          onChangeText={setCarbsText}
          placeholder="0"
          suffix={t('common.grams')}
          error={carbsText.length > 0 && carbs === null ? t('savedFoods.macroError') : undefined}
        />
        <NumberField
          label={t('savedFoods.fatPer100gLabel')}
          value={fatText}
          onChangeText={setFatText}
          placeholder="0"
          suffix={t('common.grams')}
          error={fatText.length > 0 && fat === null ? t('savedFoods.macroError') : undefined}
        />

        {activeMutation.error ? (
          <ThemedText type="small" style={styles.error}>
            {activeMutation.error instanceof AppError
              ? t(activeMutation.error.i18nKey)
              : activeMutation.error instanceof Error
                ? activeMutation.error.message
                : t('common.genericError')}
          </ThemedText>
        ) : null}

        <Pressable
          onPress={handleSubmit}
          disabled={!isValid || activeMutation.isPending}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView
            type={isValid ? 'backgroundSelected' : 'backgroundElement'}
            style={[styles.button, (!isValid || activeMutation.isPending) && styles.disabled]}>
            <ThemedText type="smallBold">
              {activeMutation.isPending ? '...' : isEditing ? t('settings.saveChanges') : t('addFoodLog.addButton')}
            </ThemedText>
          </ThemedView>
        </Pressable>

        {isEditing ? (
          <Pressable onPress={handleDeletePress} disabled={deleting} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundElement" style={[styles.button, deleting && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.deleteText}>
                {deleting ? '...' : deleteArmed ? t('settings.confirm') : t('common.delete')}
              </ThemedText>
            </ThemedView>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
  },
  error: {
    color: '#E5484D',
  },
  deleteText: {
    color: '#E5484D',
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});

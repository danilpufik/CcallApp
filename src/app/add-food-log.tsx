import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import { useFoodLogs, type MealType } from '@/features/food-log/use-today-food-logs';
import { canSaveToMyFoods, findSavedFoodMatch, roundTo1, type Per100gValues } from '@/features/saved-foods/saved-food-match';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { useConfirmAction } from '@/hooks/use-confirm-action';
import { useTheme } from '@/hooks/use-theme';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { useIsOnline } from '@/lib/network';
import { asString, parseNonNegativeInt, parseParamNumber } from '@/lib/parsers';

type Per100g = Per100gValues;

function textFor(value: number | null): string {
  return value !== null ? String(Math.round(value)) : '';
}

export default function AddFoodLogScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);

  function isMealType(value: string | undefined): value is MealType {
    return mealTypeOptions.some((option) => option.value === value);
  }

  const params = useLocalSearchParams<{
    id?: string;
    date?: string;
    name?: string;
    brand?: string;
    barcode?: string;
    mealType?: string;
    calories?: string;
    protein?: string;
    carbs?: string;
    fat?: string;
    caloriesPer100g?: string;
    proteinPer100g?: string;
    carbsPer100g?: string;
    fatPer100g?: string;
  }>();

  const date = asString(params.date) ?? getLocalDateString();
  const { addFoodLog, updateFoodLog } = useFoodLogs(date);
  const { data: savedFoods, addSavedFood, deleteSavedFood } = useSavedFoods();
  const isOnline = useIsOnline();
  // Empty strings mean "absent" — saved_foods has a unique (user_id, barcode)
  // index, so an empty-string barcode would collide across barcode-less products.
  const brand = asString(params.brand)?.trim() || null;
  const barcode = asString(params.barcode)?.trim() || null;

  const editingId = asString(params.id) ?? null;
  const isEditing = editingId !== null;

  const per100g = useMemo<Per100g | null>(() => {
    const calories = parseParamNumber(params.caloriesPer100g);
    const protein = parseParamNumber(params.proteinPer100g);
    const carbs = parseParamNumber(params.carbsPer100g);
    const fat = parseParamNumber(params.fatPer100g);
    if (calories === null && protein === null && carbs === null && fat === null) {
      return null;
    }
    return { calories, protein, carbs, fat };
  }, [params.caloriesPer100g, params.proteinPer100g, params.carbsPer100g, params.fatPer100g]);

  const [name, setName] = useState(() => asString(params.name) ?? '');
  const [mealType, setMealType] = useState<MealType>(() => {
    const paramMealType = asString(params.mealType);
    return isMealType(paramMealType) ? paramMealType : 'breakfast';
  });
  const [quantityText, setQuantityText] = useState('100');
  const [caloriesText, setCaloriesText] = useState(() => textFor(per100g?.calories ?? parseParamNumber(params.calories)));
  const [proteinText, setProteinText] = useState(() => textFor(per100g?.protein ?? parseParamNumber(params.protein)));
  const [carbsText, setCarbsText] = useState(() => textFor(per100g?.carbs ?? parseParamNumber(params.carbs)));
  const [fatText, setFatText] = useState(() => textFor(per100g?.fat ?? parseParamNumber(params.fat)));

  function handleQuantityChange(text: string) {
    setQuantityText(text);
    if (!per100g) {
      return;
    }
    const grams = parseFloat(text.replace(',', '.'));
    if (!Number.isFinite(grams)) {
      return;
    }
    if (per100g.calories !== null) {
      setCaloriesText(String(Math.round((per100g.calories * grams) / 100)));
    }
    if (per100g.protein !== null) {
      setProteinText(String(Math.round((per100g.protein * grams) / 100)));
    }
    if (per100g.carbs !== null) {
      setCarbsText(String(Math.round((per100g.carbs * grams) / 100)));
    }
    if (per100g.fat !== null) {
      setFatText(String(Math.round((per100g.fat * grams) / 100)));
    }
  }

  const isNameValid = name.trim().length > 0;
  const calories = parseNonNegativeInt(caloriesText);
  const protein = parseNonNegativeInt(proteinText);
  const carbs = parseNonNegativeInt(carbsText);
  const fat = parseNonNegativeInt(fatText);
  const isValid = isNameValid && calories !== null && protein !== null && carbs !== null && fat !== null;

  const activeMutation = isEditing ? updateFoodLog : addFoodLog;

  // The star button only makes sense when we know the per-100g nutrition
  // (an OFF product or a saved food) — a manual entry has no per100g at all,
  // and saved_foods' four nutrient columns are all NOT NULL, so a partial
  // per100g (e.g. OFF missing protein) can't be saved either.
  const canSaveAsFood = canSaveToMyFoods(per100g);
  const savedMatch = canSaveAsFood && per100g !== null ? findSavedFoodMatch(savedFoods ?? [], barcode, name, per100g) : null;
  const alreadySaved = savedMatch !== null;

  function handleSaveToMyFoods() {
    if (!canSaveAsFood || per100g === null) {
      return;
    }
    const { calories: c, protein: p, carbs: cb, fat: f } = per100g;
    if (c === null || p === null || cb === null || f === null) {
      return;
    }
    addSavedFood.mutate({
      name: name.trim(),
      brand,
      barcode,
      calories_per_100g: roundTo1(c),
      protein_per_100g: roundTo1(p),
      carbs_per_100g: roundTo1(cb),
      fat_per_100g: roundTo1(f),
      is_custom: false,
    });
  }

  function handleRemoveFromMyFoods() {
    if (savedMatch) {
      deleteSavedFood.mutate(savedMatch.id);
    }
  }

  // The star becomes a toggle: tapping it again while saved removes the
  // record instead. Alert.alert is a no-op on web (see use-confirm-action.ts),
  // so the second tap is gated by the same timed confirm as everywhere else,
  // rather than a native-only dialog.
  const { armed: removeArmed, press: pressStar } = useConfirmAction(handleRemoveFromMyFoods);

  function handleStarPress() {
    if (alreadySaved) {
      pressStar();
    } else {
      handleSaveToMyFoods();
    }
  }

  function handleSubmit() {
    if (!isValid || calories === null || protein === null || carbs === null || fat === null) {
      return;
    }
    const entry = {
      name: name.trim(),
      meal_type: mealType,
      calories,
      protein_g: protein,
      carbs_g: carbs,
      fat_g: fat,
    };
    if (isEditing && editingId) {
      updateFoodLog.mutate({ id: editingId, ...entry }, isOnline ? { onSuccess: () => router.back() } : undefined);
    } else {
      addFoodLog.mutate(entry, isOnline ? { onSuccess: () => router.back() } : undefined);
    }
    if (!isOnline) {
      // Queued (see food-log-mutations.ts): don't wait for a server
      // round-trip that can't happen right now — the optimistic update
      // already landed in the cache, so there's nothing to show here.
      router.back();
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: isEditing ? t('modals.editFood') : t('modals.addFood') }} />
      <ScrollView contentContainerStyle={styles.content}>
        <AuthField
          label={t('addFoodLog.nameLabel')}
          value={name}
          onChangeText={setName}
          placeholder={t('addFoodLog.namePlaceholder')}
          autoCapitalize="sentences"
          error={name.length === 0 ? undefined : !isNameValid ? t('addFoodLog.nameError') : undefined}
        />

        {canSaveAsFood ? (
          <Pressable
            onPress={handleStarPress}
            disabled={addSavedFood.isPending || deleteSavedFood.isPending}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type={alreadySaved ? 'backgroundElement' : 'backgroundSelected'} style={styles.starRow}>
              <SymbolView
                name={{
                  ios: alreadySaved ? 'star.fill' : 'star',
                  android: alreadySaved ? 'star' : 'star_border',
                  web: alreadySaved ? 'star' : 'star_border',
                }}
                size={16}
                tintColor={theme.text}
              />
              <ThemedText type="small">
                {alreadySaved
                  ? removeArmed
                    ? t('settings.confirm')
                    : t('savedFoods.savedState')
                  : t('savedFoods.addToMyFoods')}
              </ThemedText>
            </ThemedView>
          </Pressable>
        ) : null}

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('addFoodLog.mealTypeLabel')}
          </ThemedText>
          <SegmentedControl options={mealTypeOptions} value={mealType} onChange={setMealType} />
        </View>

        {per100g ? (
          <NumberField
            label={t('addFoodLog.quantityLabel')}
            value={quantityText}
            onChangeText={handleQuantityChange}
            placeholder="100"
            suffix={t('common.grams')}
            keyboardType="number-pad"
          />
        ) : null}

        <NumberField
          label={t('today.calories')}
          value={caloriesText}
          onChangeText={setCaloriesText}
          placeholder="0"
          suffix={t('common.kcal')}
          keyboardType="number-pad"
        />
        <NumberField
          label={t('settings.protein')}
          value={proteinText}
          onChangeText={setProteinText}
          placeholder="0"
          suffix={t('common.grams')}
          keyboardType="number-pad"
        />
        <NumberField
          label={t('settings.carbs')}
          value={carbsText}
          onChangeText={setCarbsText}
          placeholder="0"
          suffix={t('common.grams')}
          keyboardType="number-pad"
        />
        <NumberField
          label={t('settings.fat')}
          value={fatText}
          onChangeText={setFatText}
          placeholder="0"
          suffix={t('common.grams')}
          keyboardType="number-pad"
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
  field: {
    gap: Spacing.two,
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    alignSelf: 'flex-start',
  },
  error: {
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

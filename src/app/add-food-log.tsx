import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTodayFoodLogs, type MealType } from '@/features/food-log/use-today-food-logs';

const MEAL_TYPE_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Сніданок' },
  { value: 'lunch', label: 'Обід' },
  { value: 'dinner', label: 'Вечеря' },
  { value: 'snack', label: 'Перекус' },
];

interface Per100g {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

function asString(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function parseParamNumber(value: string | string[] | undefined): number | null {
  const raw = asString(value);
  if (raw === undefined) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function isMealType(value: string | undefined): value is MealType {
  return MEAL_TYPE_OPTIONS.some((option) => option.value === value);
}

function textFor(value: number | null): string {
  return value !== null ? String(Math.round(value)) : '';
}

export default function AddFoodLogScreen() {
  const router = useRouter();
  const { addFoodLog, updateFoodLog } = useTodayFoodLogs();
  const params = useLocalSearchParams<{
    id?: string;
    name?: string;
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

  function parseNonNegativeInt(text: string): number | null {
    if (!/^\d+$/.test(text)) {
      return null;
    }
    return parseInt(text, 10);
  }

  const isNameValid = name.trim().length > 0;
  const calories = parseNonNegativeInt(caloriesText);
  const protein = parseNonNegativeInt(proteinText);
  const carbs = parseNonNegativeInt(carbsText);
  const fat = parseNonNegativeInt(fatText);
  const isValid = isNameValid && calories !== null && protein !== null && carbs !== null && fat !== null;

  const activeMutation = isEditing ? updateFoodLog : addFoodLog;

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
      updateFoodLog.mutate(
        { id: editingId, ...entry },
        {
          onSuccess: () => router.back(),
        }
      );
    } else {
      addFoodLog.mutate(entry, {
        onSuccess: () => router.back(),
      });
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: isEditing ? 'Редагувати запис' : 'Додати їжу' }} />
      <ScrollView contentContainerStyle={styles.content}>
        <AuthField
          label="Назва"
          value={name}
          onChangeText={setName}
          placeholder="Напр. Вівсянка з бананом"
          autoCapitalize="sentences"
          error={name.length === 0 ? undefined : !isNameValid ? 'Вкажіть назву' : undefined}
        />

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Прийом їжі
          </ThemedText>
          <SegmentedControl options={MEAL_TYPE_OPTIONS} value={mealType} onChange={setMealType} />
        </View>

        {per100g ? (
          <NumberField
            label="Кількість"
            value={quantityText}
            onChangeText={handleQuantityChange}
            placeholder="100"
            suffix="г"
            keyboardType="number-pad"
          />
        ) : null}

        <NumberField
          label="Калорії"
          value={caloriesText}
          onChangeText={setCaloriesText}
          placeholder="0"
          suffix="ккал"
          keyboardType="number-pad"
        />
        <NumberField
          label="Білки"
          value={proteinText}
          onChangeText={setProteinText}
          placeholder="0"
          suffix="г"
          keyboardType="number-pad"
        />
        <NumberField
          label="Вуглеводи"
          value={carbsText}
          onChangeText={setCarbsText}
          placeholder="0"
          suffix="г"
          keyboardType="number-pad"
        />
        <NumberField
          label="Жири"
          value={fatText}
          onChangeText={setFatText}
          placeholder="0"
          suffix="г"
          keyboardType="number-pad"
        />

        {activeMutation.error ? (
          <ThemedText type="small" style={styles.error}>
            {activeMutation.error instanceof Error ? activeMutation.error.message : 'Сталася помилка. Спробуйте ще раз.'}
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
              {activeMutation.isPending ? '...' : isEditing ? 'Зберегти зміни' : 'Додати'}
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

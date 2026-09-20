import { useRouter } from 'expo-router';
import { useState } from 'react';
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

export default function AddFoodLogScreen() {
  const router = useRouter();
  const { addFoodLog } = useTodayFoodLogs();

  const [name, setName] = useState('');
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [caloriesText, setCaloriesText] = useState('');
  const [proteinText, setProteinText] = useState('');
  const [carbsText, setCarbsText] = useState('');
  const [fatText, setFatText] = useState('');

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

  function handleSubmit() {
    if (!isValid || calories === null || protein === null || carbs === null || fat === null) {
      return;
    }
    addFoodLog.mutate(
      {
        name: name.trim(),
        meal_type: mealType,
        calories,
        protein_g: protein,
        carbs_g: carbs,
        fat_g: fat,
      },
      {
        onSuccess: () => router.back(),
      }
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <AuthField
          label="Назва"
          value={name}
          onChangeText={setName}
          placeholder="Напр. Вівсянка з бананом"
          autoCapitalize="sentences"
          error={name.length === 0 ? undefined : !isNameValid ? "Вкажіть назву" : undefined}
        />

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            Прийом їжі
          </ThemedText>
          <SegmentedControl options={MEAL_TYPE_OPTIONS} value={mealType} onChange={setMealType} />
        </View>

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

        {addFoodLog.error ? (
          <ThemedText type="small" style={styles.error}>
            {addFoodLog.error instanceof Error ? addFoodLog.error.message : 'Сталася помилка. Спробуйте ще раз.'}
          </ThemedText>
        ) : null}

        <Pressable
          onPress={handleSubmit}
          disabled={!isValid || addFoodLog.isPending}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView
            type={isValid ? 'backgroundSelected' : 'backgroundElement'}
            style={[styles.button, (!isValid || addFoodLog.isPending) && styles.disabled]}>
            <ThemedText type="smallBold">{addFoodLog.isPending ? '...' : 'Додати'}</ThemedText>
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

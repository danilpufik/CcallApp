import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, ScreenFadeIn, ScreenGlow } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { addIngredient } from '@/features/recipes/recipe-draft-store';
import {
  buildIngredientFromPer100g,
  buildIngredientFromRecentEntry,
  isValidGrams,
  isValidIngredientName,
  isValidPer100gInput,
  isValidPieceWeight,
  isValidPieces,
  normalizeIngredientName,
} from '@/features/recipes/ingredient-form';
import { asString, parseParamNumber } from '@/lib/parsers';
import { generateUuid } from '@/lib/uuid';

type Unit = 'g' | 'piece';
type Source = 'product' | 'saved' | 'manual' | 'recent';

function textFor(value: number | null): string {
  return value !== null ? String(value) : '';
}

export default function RecipeIngredientScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    source?: string;
    name?: string;
    caloriesPer100g?: string;
    proteinPer100g?: string;
    carbsPer100g?: string;
    fatPer100g?: string;
    calories?: string;
    protein?: string;
    carbs?: string;
    fat?: string;
  }>();

  const source: Source = params.source === 'saved' || params.source === 'manual' || params.source === 'recent' ? params.source : 'product';
  const isManual = source === 'manual';
  const isRecent = source === 'recent';

  const [name, setName] = useState(() => normalizeIngredientName(asString(params.name)));
  const [caloriesText, setCaloriesText] = useState(() => textFor(parseParamNumber(params.caloriesPer100g)));
  const [proteinText, setProteinText] = useState(() => textFor(parseParamNumber(params.proteinPer100g)));
  const [carbsText, setCarbsText] = useState(() => textFor(parseParamNumber(params.carbsPer100g)));
  const [fatText, setFatText] = useState(() => textFor(parseParamNumber(params.fatPer100g)));
  const [unit, setUnit] = useState<Unit>('g');
  const [gramsText, setGramsText] = useState('100');
  const [piecesText, setPiecesText] = useState('1');
  const [pieceWeightText, setPieceWeightText] = useState('');

  const UNIT_OPTIONS: { value: Unit; label: string }[] = [
    { value: 'g', label: t('recipes.unitGrams') },
    { value: 'piece', label: t('recipes.unitPieces') },
  ];

  const isNameValid = isValidIngredientName(name);
  const calories = parseParamNumber(caloriesText) ?? Number(caloriesText.replace(',', '.'));
  const protein = Number(proteinText.replace(',', '.'));
  const carbs = Number(carbsText.replace(',', '.'));
  const fat = Number(fatText.replace(',', '.'));
  const per100gValid = isValidPer100gInput({ calories, protein, carbs, fat });

  const grams = Number(gramsText.replace(',', '.'));
  const gramsValid = isValidGrams(grams);
  const pieces = Number(piecesText.replace(',', '.'));
  const piecesValid = isValidPieces(pieces);
  const pieceWeight = Number(pieceWeightText.replace(',', '.'));
  const pieceWeightValid = isValidPieceWeight(pieceWeight);

  const quantityValid = unit === 'g' ? gramsValid : piecesValid && pieceWeightValid;
  const isValid = isRecent ? isNameValid : isNameValid && per100gValid && quantityValid;

  function handleSave() {
    if (isRecent) {
      if (!isNameValid) {
        return;
      }
      const entry = {
        calories: Math.round(parseParamNumber(params.calories) ?? 0),
        protein_g: Math.round(parseParamNumber(params.protein) ?? 0),
        carbs_g: Math.round(parseParamNumber(params.carbs) ?? 0),
        fat_g: Math.round(parseParamNumber(params.fat) ?? 0),
      };
      addIngredient(buildIngredientFromRecentEntry(generateUuid(), name.trim(), entry));
      router.dismissTo('/recipe-edit');
      return;
    }
    if (!isValid) {
      return;
    }
    const per100g = { calories, protein, carbs, fat };
    const quantity = unit === 'g' ? ({ unit: 'g', grams } as const) : ({ unit: 'piece', pieces, pieceWeightG: pieceWeight } as const);
    addIngredient(buildIngredientFromPer100g(generateUuid(), name.trim(), per100g, quantity));
    router.dismissTo('/recipe-edit');
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <Stack.Screen options={{ title: t('recipes.ingredientTitle') }} />
        <ScreenFadeIn>
        <CenteredColumn>
          <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        {/* Editable for manual entry, and as a safety net whenever an imported
            name turns out invalid (e.g. empty) — otherwise the user is stuck. */}
        {isManual || !isNameValid ? (
          <AuthField
            label={t('recipes.ingredientNameLabel')}
            value={name}
            onChangeText={setName}
            autoCapitalize="sentences"
            error={name.length > 0 && !isNameValid ? t('recipes.ingredientNameError') : undefined}
          />
        ) : (
          <ThemedText type="headline">{name}</ThemedText>
        )}

        {isRecent ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('recipes.recentPortionLabel')}: {params.calories} {t('common.kcal')}
          </ThemedText>
        ) : (
          <View style={styles.card}>
            {isManual ? (
              <>
                <NumberField
                  label={t('recipes.caloriesPer100gLabel')}
                  value={caloriesText}
                  onChangeText={setCaloriesText}
                  suffix={t('common.kcal')}
                  error={caloriesText.length > 0 && !(calories >= 0 && calories <= 900) ? t('recipes.caloriesError') : undefined}
                />
                <NumberField
                  label={t('recipes.proteinPer100gLabel')}
                  value={proteinText}
                  onChangeText={setProteinText}
                  suffix={t('common.grams')}
                  error={proteinText.length > 0 && !(protein >= 0 && protein <= 100) ? t('recipes.macroError') : undefined}
                />
                <NumberField
                  label={t('recipes.carbsPer100gLabel')}
                  value={carbsText}
                  onChangeText={setCarbsText}
                  suffix={t('common.grams')}
                  error={carbsText.length > 0 && !(carbs >= 0 && carbs <= 100) ? t('recipes.macroError') : undefined}
                />
                <NumberField
                  label={t('recipes.fatPer100gLabel')}
                  value={fatText}
                  onChangeText={setFatText}
                  suffix={t('common.grams')}
                  error={fatText.length > 0 && !(fat >= 0 && fat <= 100) ? t('recipes.macroError') : undefined}
                />
              </>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                {t('recipes.caloriesPer100gLabel')}: {caloriesText} {t('common.kcal')}
              </ThemedText>
            )}

            <SegmentedControl options={UNIT_OPTIONS} value={unit} onChange={setUnit} />

            {unit === 'g' ? (
              <NumberField
                label={t('recipes.gramsLabel')}
                value={gramsText}
                onChangeText={setGramsText}
                suffix={t('common.grams')}
                error={gramsText.length > 0 && !gramsValid ? t('recipes.gramsError') : undefined}
              />
            ) : (
              <>
                <NumberField
                  label={t('recipes.piecesLabel')}
                  value={piecesText}
                  onChangeText={setPiecesText}
                  error={piecesText.length > 0 && !piecesValid ? t('recipes.piecesError') : undefined}
                />
                <NumberField
                  label={t('recipes.pieceWeightLabel')}
                  value={pieceWeightText}
                  onChangeText={setPieceWeightText}
                  suffix={t('common.grams')}
                  error={pieceWeightText.length > 0 && !pieceWeightValid ? t('recipes.pieceWeightError') : undefined}
                />
              </>
            )}
          </View>
        )}

            <Button variant="primary" size="md" fullWidth disabled={!isValid} onPress={handleSave}>
              {t('recipes.saveIngredientButton')}
            </Button>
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
  card: {
    gap: Spacing.three,
  },
});

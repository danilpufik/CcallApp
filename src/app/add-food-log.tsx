import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, CenteredColumn, Chip, useConfirmDialog, useUndoToast } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { parsePortions, scaleFoodLogMacros } from '@/features/food-log/food-log-scaling';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import { useFoodLogs, type MealType } from '@/features/food-log/use-today-food-logs';
import { canSaveToMyFoods, findSavedFoodMatch, roundTo1, type Per100gValues } from '@/features/saved-foods/saved-food-match';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';
import { asString, parseNonNegativeDecimal1, parseNonNegativeInt, parseParamNumber } from '@/lib/parsers';

type Per100g = Per100gValues;

function textFor(value: number | null): string {
  return value !== null ? String(Math.round(value)) : '';
}

function textForDecimal1(value: number | null): string {
  return value !== null ? String(roundTo1(value)) : '';
}

export default function AddFoodLogScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { confirm } = useConfirmDialog();
  const { showUndo } = useUndoToast();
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
  const { addFoodLog, updateFoodLog, deleteFoodLog } = useFoodLogs(date);
  const { data: savedFoods, addSavedFood, deleteSavedFood } = useSavedFoods();
  const isOnline = useIsOnline();
  // Empty strings mean "absent" — saved_foods has a unique (user_id, barcode)
  // index, so an empty-string barcode would collide across barcode-less products.
  const brand = asString(params.brand)?.trim() || null;
  const barcode = asString(params.barcode)?.trim() || null;

  const editingId = asString(params.id) ?? null;
  const isEditing = editingId !== null;
  const [deleting, setDeleting] = useState(false);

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
  const [proteinText, setProteinText] = useState(() => textForDecimal1(per100g?.protein ?? parseParamNumber(params.protein)));
  const [carbsText, setCarbsText] = useState(() => textForDecimal1(per100g?.carbs ?? parseParamNumber(params.carbs)));
  const [fatText, setFatText] = useState(() => textForDecimal1(per100g?.fat ?? parseParamNumber(params.fat)));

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
      setProteinText(String(roundTo1((per100g.protein * grams) / 100)));
    }
    if (per100g.carbs !== null) {
      setCarbsText(String(roundTo1((per100g.carbs * grams) / 100)));
    }
    if (per100g.fat !== null) {
      setFatText(String(roundTo1((per100g.fat * grams) / 100)));
    }
  }

  // Editing an already-logged entry with no per-100g reference (it wasn't
  // added from a search result/barcode) — "portions" lets the user rescale
  // the whole entry relative to exactly what was originally logged, without
  // needing a stored per-100g baseline at all.
  const originalMacros = useMemo(() => {
    if (!isEditing || per100g) {
      return null;
    }
    const originalCalories = parseParamNumber(params.calories);
    const originalProtein = parseParamNumber(params.protein);
    const originalCarbs = parseParamNumber(params.carbs);
    const originalFat = parseParamNumber(params.fat);
    if (originalCalories === null || originalProtein === null || originalCarbs === null || originalFat === null) {
      return null;
    }
    return { calories: originalCalories, protein: originalProtein, carbs: originalCarbs, fat: originalFat };
  }, [isEditing, per100g, params.calories, params.protein, params.carbs, params.fat]);

  const [portionsText, setPortionsText] = useState('1');

  function handlePortionsChange(text: string) {
    setPortionsText(text);
    if (!originalMacros) {
      return;
    }
    const portions = parsePortions(text);
    if (portions === null) {
      return;
    }
    const scaled = scaleFoodLogMacros(originalMacros, portions);
    setCaloriesText(String(scaled.calories));
    setProteinText(String(scaled.protein));
    setCarbsText(String(scaled.carbs));
    setFatText(String(scaled.fat));
  }

  const isNameValid = name.trim().length > 0;
  const calories = parseNonNegativeInt(caloriesText);
  const protein = parseNonNegativeDecimal1(proteinText);
  const carbs = parseNonNegativeDecimal1(carbsText);
  const fat = parseNonNegativeDecimal1(fatText);
  const showPortions = originalMacros !== null;
  const portions = showPortions ? parsePortions(portionsText) : 1;
  const isValid = isNameValid && calories !== null && protein !== null && carbs !== null && fat !== null && portions !== null;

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

  function handleStarPress() {
    if (alreadySaved) {
      confirm({
        title: t('confirm.deleteTitle', { name: name.trim() }),
        message: t('confirm.deleteMessage'),
        confirmLabel: t('common.delete'),
        onConfirm: handleRemoveFromMyFoods,
      });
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
    haptic.success();
    if (isEditing && editingId) {
      updateFoodLog.mutate({ id: editingId, ...entry }, isOnline ? { onSuccess: () => goBackOr(router) } : undefined);
    } else {
      addFoodLog.mutate(entry, isOnline ? { onSuccess: () => goBackOr(router) } : undefined);
    }
    if (!isOnline) {
      // Queued (see food-log-mutations.ts): don't wait for a server
      // round-trip that can't happen right now — the optimistic update
      // already landed in the cache, so there's nothing to show here.
      goBackOr(router);
    }
  }

  function performDelete() {
    if (!editingId) {
      return;
    }
    // Snapshot exactly what's on screen right now — the simplest, most
    // reliable "undo" available: a fresh insert via the same add-mutation
    // every other entry goes through, not a rollback of the delete's own
    // optimistic update. Restores whatever was showing even if the user
    // had unsaved edits in progress when they hit delete (there was never
    // a saved version of those edits to restore separately).
    const deletedEntry = {
      name: name.trim(),
      meal_type: mealType,
      calories: calories ?? 0,
      protein_g: protein ?? 0,
      carbs_g: carbs ?? 0,
      fat_g: fat ?? 0,
    };
    setDeleting(true);
    deleteFoodLog.mutate(
      editingId,
      isOnline ? { onSuccess: () => goBackOr(router), onError: () => setDeleting(false) } : undefined
    );
    showUndo({
      message: t('common.deletedMessage'),
      onUndo: () => addFoodLog.mutate(deletedEntry),
    });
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
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: isEditing ? t('modals.editFood') : t('modals.addFood') }} />
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <AuthFieldWithStar
          name={name}
          onChangeName={setName}
          isNameValid={isNameValid}
          canSaveAsFood={canSaveAsFood}
          alreadySaved={alreadySaved}
          onStarPress={handleStarPress}
          starPending={addSavedFood.isPending || deleteSavedFood.isPending}
        />

        <View style={styles.field}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('addFoodLog.mealTypeLabel')}
          </ThemedText>
          <View style={styles.chipRow}>
            {mealTypeOptions.map((option) => (
              <Chip key={option.value} label={option.label} tone="soft" selected={option.value === mealType} onPress={() => setMealType(option.value)} />
            ))}
          </View>
        </View>

        <Card padded="large" style={styles.nutritionCard}>
          {per100g ? (
            <NumberField
              label={t('addFoodLog.quantityLabel')}
              value={quantityText}
              onChangeText={handleQuantityChange}
              suffix={t('common.grams')}
              keyboardType="decimal-pad"
            />
          ) : null}
          {showPortions ? (
            <NumberField
              label={t('addFoodLog.portionsLabel')}
              value={portionsText}
              onChangeText={handlePortionsChange}
              keyboardType="decimal-pad"
              error={portions === null ? t('addFoodLog.portionsError') : undefined}
            />
          ) : null}

          <NumberField
            label={t('today.calories')}
            value={caloriesText}
            onChangeText={setCaloriesText}
            suffix={t('common.kcal')}
            keyboardType="number-pad"
          />
          <NumberField
            label={t('settings.protein')}
            value={proteinText}
            onChangeText={setProteinText}
            suffix={t('common.grams')}
            keyboardType="decimal-pad"
          />
          <NumberField
            label={t('settings.carbs')}
            value={carbsText}
            onChangeText={setCarbsText}
            suffix={t('common.grams')}
            keyboardType="decimal-pad"
          />
          <NumberField
            label={t('settings.fat')}
            value={fatText}
            onChangeText={setFatText}
            suffix={t('common.grams')}
            keyboardType="decimal-pad"
          />
        </Card>

        {activeMutation.error ? (
          <ThemedText type="small" themeColor="danger">
            {activeMutation.error instanceof AppError
              ? t(activeMutation.error.i18nKey)
              : activeMutation.error instanceof Error
                ? activeMutation.error.message
                : t('common.genericError')}
          </ThemedText>
        ) : null}

        <Button
          variant="primary"
          size="md"
          fullWidth
          disabled={!isValid}
          loading={activeMutation.isPending}
          onPress={handleSubmit}>
          {isEditing ? t('settings.saveChanges') : t('addFoodLog.addButton')}
        </Button>

        {isEditing ? (
          <Button variant="danger" fullWidth disabled={deleting} onPress={handleDeletePress}>
            {deleting ? '...' : t('common.delete')}
          </Button>
        ) : null}
      </ScrollView>
      </CenteredColumn>
    </SafeAreaView>
  );
}

type AuthFieldWithStarProps = {
  name: string;
  onChangeName: (value: string) => void;
  isNameValid: boolean;
  canSaveAsFood: boolean;
  alreadySaved: boolean;
  onStarPress: () => void;
  starPending: boolean;
};

/** The name field plus the inline "save to my foods" toggle right under it
 * — kept as one small local component just to avoid repeating the error
 * logic inline in the main render. */
function AuthFieldWithStar({
  name,
  onChangeName,
  isNameValid,
  canSaveAsFood,
  alreadySaved,
  onStarPress,
  starPending,
}: AuthFieldWithStarProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.field}>
      <AuthField
        label={t('addFoodLog.nameLabel')}
        value={name}
        onChangeText={onChangeName}
        autoCapitalize="sentences"
        error={name.length === 0 ? undefined : !isNameValid ? t('addFoodLog.nameError') : undefined}
      />
      {canSaveAsFood ? (
        <Button variant={alreadySaved ? 'secondary' : 'soft'} size="sm" disabled={starPending} onPress={onStarPress}>
          {alreadySaved ? t('savedFoods.savedState') : t('savedFoods.addToMyFoods')}
        </Button>
      ) : null}
    </View>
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
  field: {
    gap: Spacing.two,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  nutritionCard: {
    gap: Spacing.three,
  },
});

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, Chip, ScreenFadeIn, ScreenGlow, useConfirmDialog, useUndoToast } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Layout, Spacing } from '@/constants/theme';
import { parsePortions, scaleFoodLogMacros } from '@/features/food-log/food-log-scaling';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import { matchesQuantityPreset, QUANTITY_PRESETS_G } from '@/features/food-log/quantity-presets';
import { useFoodLogs, type MealType } from '@/features/food-log/use-today-food-logs';
import { canSaveToMyFoods, findSavedFoodMatch, roundTo1, type Per100gValues } from '@/features/saved-foods/saved-food-match';
import { useSavedFoods } from '@/features/saved-foods/use-saved-foods';
import { useTheme } from '@/hooks/use-theme';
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
  const theme = useTheme();
  const { confirm } = useConfirmDialog();
  const { showUndo } = useUndoToast();
  const [manualEditOpen, setManualEditOpen] = useState(false);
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
    /** Optional initial quantity (grams) for a per-100g entry — e.g. a local
     * dish's typical portion. Absent/invalid falls back to 100g, same as
     * before this param existed. */
    quantityG?: string;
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

  // Only meaningful alongside per100g — defaults to 100 (unchanged
  // behavior) when absent, invalid, or there's no per-100g reference at all.
  const initialQuantityG = parseParamNumber(params.quantityG) ?? 100;
  const scaledFromPer100g = (perValue: number | null | undefined): number | null =>
    perValue != null ? (perValue * initialQuantityG) / 100 : null;

  const [name, setName] = useState(() => asString(params.name) ?? '');
  const [mealType, setMealType] = useState<MealType>(() => {
    const paramMealType = asString(params.mealType);
    return isMealType(paramMealType) ? paramMealType : 'breakfast';
  });
  const [quantityText, setQuantityText] = useState(() => (per100g ? String(initialQuantityG) : '100'));
  const [caloriesText, setCaloriesText] = useState(() => textFor(scaledFromPer100g(per100g?.calories) ?? parseParamNumber(params.calories)));
  const [proteinText, setProteinText] = useState(() => textForDecimal1(scaledFromPer100g(per100g?.protein) ?? parseParamNumber(params.protein)));
  const [carbsText, setCarbsText] = useState(() => textForDecimal1(scaledFromPer100g(per100g?.carbs) ?? parseParamNumber(params.carbs)));
  const [fatText, setFatText] = useState(() => textForDecimal1(scaledFromPer100g(per100g?.fat) ?? parseParamNumber(params.fat)));
  // Set the moment the user types into any of the "editManually" macro
  // fields directly — once true, a quantity change no longer overwrites
  // their edits (it still updates quantityText itself).
  const [macrosEditedManually, setMacrosEditedManually] = useState(false);

  function handleManualMacroChange(setter: (text: string) => void, text: string) {
    setMacrosEditedManually(true);
    setter(text);
  }

  function handleQuantityChange(text: string) {
    setQuantityText(text);
    if (!per100g || macrosEditedManually) {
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
      // Not confirm.deleteMessage ("This action cannot be undone") — this deletion IS undoable, via the undo toast shown right after.
      message: t('confirm.deleteUndoableMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: performDelete,
    });
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: isEditing ? t('modals.editFood') : t('modals.addFood') }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenFadeIn>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        <View style={styles.field}>
          <AuthField
            label={t('addFoodLog.nameLabel')}
            value={name}
            onChangeText={setName}
            autoCapitalize="sentences"
            error={name.length === 0 ? undefined : !isNameValid ? t('addFoodLog.nameError') : undefined}
          />
          {per100g && brand ? (
            <ThemedText type="caption" themeColor="textSecondary">
              {brand}
            </ThemedText>
          ) : null}
        </View>

        {per100g ? (
          <>
            <View style={styles.field}>
              <NumberField
                label={t('addFoodLog.quantityLabel')}
                value={quantityText}
                onChangeText={handleQuantityChange}
                suffix={t('common.grams')}
                keyboardType="decimal-pad"
              />
              <View style={styles.chipRow}>
                {QUANTITY_PRESETS_G.map((preset) => (
                  <Chip
                    key={preset}
                    label={`${preset} ${t('common.grams')}`}
                    tone="soft"
                    selected={matchesQuantityPreset(quantityText, preset)}
                    onPress={() => handleQuantityChange(String(preset))}
                  />
                ))}
              </View>
            </View>

            <View style={styles.summaryCard}>
              <ThemedText type="display" numeric style={styles.summaryCalories}>
                {caloriesText || '0'}{' '}
                <ThemedText type="caption" themeColor="textSecondary">
                  {t('common.kcal')}
                </ThemedText>
              </ThemedText>
              <View style={styles.summaryMacroRow}>
                <SummaryMacroCell colorKey="protein" value={proteinText} label={t('today.proteinShort')} />
                <SummaryMacroCell colorKey="carbs" value={carbsText} label={t('today.carbsShort')} />
                <SummaryMacroCell colorKey="fat" value={fatText} label={t('today.fatShort')} />
              </View>
              <Pressable
                onPress={() => setManualEditOpen((prev) => !prev)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('addFoodLog.editManually')}
                style={styles.manualToggle}>
                <ThemedText type="small" style={{ color: theme.primary }}>
                  {t('addFoodLog.editManually')}
                </ThemedText>
              </Pressable>
            </View>

            {manualEditOpen ? (
              <Animated.View
                entering={FadeIn.duration(Duration.base).reduceMotion(ReduceMotion.System)}
                exiting={FadeOut.duration(Duration.base).reduceMotion(ReduceMotion.System)}
                style={styles.nutritionCard}>
                <NumberField
                  label={t('today.calories')}
                  value={caloriesText}
                  onChangeText={(text) => handleManualMacroChange(setCaloriesText, text)}
                  suffix={t('common.kcal')}
                  keyboardType="number-pad"
                />
                <NumberField
                  label={t('settings.protein')}
                  value={proteinText}
                  onChangeText={(text) => handleManualMacroChange(setProteinText, text)}
                  suffix={t('common.grams')}
                  keyboardType="decimal-pad"
                />
                <NumberField
                  label={t('settings.carbs')}
                  value={carbsText}
                  onChangeText={(text) => handleManualMacroChange(setCarbsText, text)}
                  suffix={t('common.grams')}
                  keyboardType="decimal-pad"
                />
                <NumberField
                  label={t('settings.fat')}
                  value={fatText}
                  onChangeText={(text) => handleManualMacroChange(setFatText, text)}
                  suffix={t('common.grams')}
                  keyboardType="decimal-pad"
                />
              </Animated.View>
            ) : null}
          </>
        ) : (
          <View style={styles.nutritionCard}>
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
          </View>
        )}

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

        {canSaveAsFood ? (
          <View style={styles.actionsRow}>
            <Button
              variant={alreadySaved ? 'secondary' : 'soft'}
              size="sm"
              disabled={addSavedFood.isPending || deleteSavedFood.isPending}
              onPress={handleStarPress}>
              {alreadySaved ? t('savedFoods.savedState') : t('savedFoods.addToMyFoods')}
            </Button>
          </View>
        ) : null}

        {addSavedFood.error || deleteSavedFood.error ? (
          <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
            {t('savedFoods.saveToggleError')}
          </ThemedText>
        ) : null}

        {activeMutation.error ? (
          <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
            {activeMutation.error instanceof AppError
              ? t(activeMutation.error.i18nKey)
              : activeMutation.error instanceof Error
                ? activeMutation.error.message
                : t('common.genericError')}
          </ThemedText>
        ) : null}

        {isEditing ? (
          <Button variant="danger" fullWidth disabled={deleting} onPress={handleDeletePress}>
            {deleting ? '...' : t('common.delete')}
          </Button>
        ) : null}
      </ScrollView>

      <View style={[styles.bottomButtonWrap, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        <Button
          variant="primary"
          size="md"
          fullWidth
          disabled={!isValid}
          loading={activeMutation.isPending}
          onPress={handleSubmit}>
          {isEditing ? t('settings.saveChanges') : t('addFoodLog.addButtonWithCalories', { calories: calories ?? 0 })}
        </Button>
      </View>
      </CenteredColumn>
      </ScreenFadeIn>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

type SummaryMacroCellProps = {
  colorKey: 'protein' | 'carbs' | 'fat';
  value: string;
  label: string;
};

/** One read-only macro cell in the per-100g summary card — a colored dot
 * (matching "Today"'s own macro row) plus the value currently typed into
 * the field it mirrors, so it always reflects "Change manually" edits. */
function SummaryMacroCell({ colorKey, value, label }: SummaryMacroCellProps) {
  const theme = useTheme();

  return (
    <View style={styles.summaryMacroCell}>
      <View style={styles.summaryMacroLabelRow}>
        <View style={[styles.summaryMacroDot, { backgroundColor: theme[colorKey] }]} />
        <ThemedText type="caption" themeColor="textSecondary">
          {label}
        </ThemedText>
      </View>
      <ThemedText type="default" numeric>
        {value || '0'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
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
  summaryCard: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  summaryCalories: {
    textAlign: 'center',
  },
  summaryMacroRow: {
    flexDirection: 'row',
    gap: Layout.cardGap * 2,
  },
  summaryMacroCell: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  summaryMacroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  summaryMacroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  manualToggle: {
    paddingTop: Spacing.one,
  },
  actionsRow: {
    flexDirection: 'row',
  },
  bottomButtonWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
});

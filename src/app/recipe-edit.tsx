import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn, DashedNote, ListRow, ScreenFadeIn, ScreenGlow, SectionHeader, Stepper, useConfirmDialog } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Layout, Spacing } from '@/constants/theme';
import { buildRecipePayload, isValidNotes, isValidRecipeForm, isValidRecipeName } from '@/features/recipes/recipe-form';
import { ingredientNutrition, perServing, portionForLog, recipeTotals } from '@/features/recipes/recipe-nutrition';
import {
  clearDraft,
  removeIngredient,
  updateDraft,
  updateIngredient,
  useRecipeDraft,
} from '@/features/recipes/recipe-draft-store';
import type { RecipeIngredient } from '@/features/recipes/recipe-types';
import { useRecipes } from '@/features/recipes/use-recipes';
import { isValidGrams, isValidPieces } from '@/features/recipes/ingredient-form';
import { useAfterFirstPaint } from '@/hooks/use-after-first-paint';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';
import { stepValue } from '@/lib/step-value';

const MIN_SERVINGS = 1;
const MAX_SERVINGS = 50;
const MIN_PORTIONS = 0.5;
const MAX_PORTIONS = 10;
const PORTIONS_STEP = 0.5;

function roundForDisplay(value: number): number {
  return Math.round(value * 10) / 10;
}

function IngredientRow({ ingredient, onRemove, divider }: { ingredient: RecipeIngredient; onRemove: () => void; divider: boolean }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [quantityText, setQuantityText] = useState(String(ingredient.unit === 'g' ? ingredient.grams : ingredient.pieces));
  const { confirm } = useConfirmDialog();

  const quantityLabel =
    ingredient.unit === 'g' ? `${ingredient.grams} ${t('common.grams')}` : `${ingredient.pieces} ${t('recipes.unitPieces').toLowerCase()}`;

  function commitQuantity(text: string) {
    setQuantityText(text);
    const value = Number(text.replace(',', '.'));
    if (ingredient.unit === 'g' && isValidGrams(value)) {
      updateIngredient(ingredient.id, { grams: value });
    } else if (ingredient.unit === 'piece' && isValidPieces(value)) {
      updateIngredient(ingredient.id, { pieces: value });
    }
  }

  function pressRemove() {
    confirm({
      title: t('confirm.deleteTitle', { name: ingredient.name }),
      message: t('confirm.deleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: onRemove,
    });
  }

  return (
    <View>
      <ListRow
        title={ingredient.name}
        subtitle={quantityLabel}
        onPress={() => setEditing((prev) => !prev)}
        divider={divider}
        right={
          <Pressable onPress={pressRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('recipes.removeIngredientAction')}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('common.delete')}
            </ThemedText>
          </Pressable>
        }
      />
      {editing ? (
        <Animated.View
          entering={FadeIn.duration(Duration.base).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(Duration.base).reduceMotion(ReduceMotion.System)}
          style={styles.ingredientQuantityField}>
          <NumberField
            label={ingredient.unit === 'g' ? t('recipes.gramsLabel') : t('recipes.piecesLabel')}
            value={quantityText}
            onChangeText={commitQuantity}
            suffix={ingredient.unit === 'g' ? t('common.grams') : undefined}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

export default function RecipeEditScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const isOnline = useIsOnline();
  const ready = useAfterFirstPaint();
  const draft = useRecipeDraft();
  const { addRecipe, updateRecipe, deleteRecipe } = useRecipes();
  const { confirm } = useConfirmDialog();
  const [portions, setPortions] = useState(1);
  const [deleting, setDeleting] = useState(false);

  // Nothing is cleared while this screen just sits BENEATH food-search /
  // recipe-ingredient on the stack (React Navigation keeps screens below the
  // top mounted) — this only fires when recipe-edit itself is dismissed, be
  // it via back or after a successful save (which already called
  // clearDraft() itself; calling it again here is a harmless no-op).
  useEffect(() => clearDraft, []);

  const isEditing = draft?.editingId != null;
  const name = draft?.name ?? '';
  const servings = draft?.servings ?? 1;
  const notes = draft?.notes ?? '';
  const ingredients = draft?.ingredients ?? [];

  const isNameValid = isValidRecipeName(name);
  const isNotesValid = isValidNotes(notes);
  const isValid = draft !== null && isValidRecipeForm({ name, servings, notes, ingredients });

  const totals = recipeTotals(ingredients);
  const perServingValues = perServing(totals, Math.max(1, servings));
  const totalCalories = ingredients.reduce((sum, ingredient) => sum + ingredientNutrition(ingredient).calories, 0);

  const activeMutation = isEditing ? updateRecipe : addRecipe;

  function handleSubmit() {
    if (!draft || !isValid) {
      return;
    }
    const payload = buildRecipePayload({ name, servings, notes, ingredients });
    function onSaved() {
      clearDraft();
      goBackOr(router);
    }
    if (isEditing && draft.editingId) {
      updateRecipe.mutate({ id: draft.editingId, ...payload }, isOnline ? { onSuccess: onSaved } : undefined);
    } else {
      addRecipe.mutate(payload, isOnline ? { onSuccess: onSaved } : undefined);
    }
    if (!isOnline) {
      // Queued (see recipe-mutations.ts): the optimistic update already
      // landed, there's no server round-trip to wait for right now.
      onSaved();
    }
  }

  function performDelete() {
    if (!draft?.editingId) {
      return;
    }
    setDeleting(true);
    deleteRecipe.mutate(
      draft.editingId,
      isOnline
        ? {
            onSuccess: () => {
              clearDraft();
              goBackOr(router);
            },
            onError: () => setDeleting(false),
          }
        : undefined
    );
    if (!isOnline) {
      clearDraft();
      goBackOr(router);
    }
  }

  function handleDeletePress() {
    confirm({
      title: t('confirm.deleteTitle', { name }),
      message: t('confirm.deleteMessage'),
      confirmLabel: t('common.delete'),
      onConfirm: performDelete,
    });
  }

  function goToAddIngredient() {
    router.push({ pathname: '/food-search', params: { pick: 'ingredient' } });
  }

  function handleAddToLog() {
    if (!draft?.editingId) {
      return;
    }
    const amounts = portionForLog(perServingValues, portions);
    router.push({
      pathname: '/add-food-log',
      params: {
        date: getLocalDateString(),
        name,
        calories: String(amounts.calories),
        protein: String(amounts.protein),
        carbs: String(amounts.carbs),
        fat: String(amounts.fat),
      },
    });
  }

  if (!draft) {
    return (
      <>
        <ScreenGlow />
        <SafeAreaView style={styles.safeArea}>
          <Stack.Screen options={{ title: t('recipes.createTitle') }} />
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <Stack.Screen options={{ title: isEditing ? t('recipes.editTitle') : t('recipes.createTitle') }} />
        <ScreenFadeIn>
        <CenteredColumn>
          <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
            <AuthField
              label={t('recipes.nameLabel')}
              value={name}
              onChangeText={(value) => updateDraft({ name: value })}
              autoCapitalize="sentences"
              error={name.length > 0 && !isNameValid ? t('recipes.nameError') : undefined}
            />

            <ListRow
              title={t('recipes.servingsLabel')}
              action={
                <Stepper
                  display={String(servings)}
                  onDecrement={() => updateDraft({ servings: stepValue(servings, -1, MIN_SERVINGS, MAX_SERVINGS) })}
                  onIncrement={() => updateDraft({ servings: stepValue(servings, 1, MIN_SERVINGS, MAX_SERVINGS) })}
                  decrementLabel={t('common.decrease')}
                  incrementLabel={t('common.increase')}
                />
              }
            />

            <AuthField
              label={t('recipes.notesLabel')}
              value={notes}
              onChangeText={(value) => updateDraft({ notes: value })}
              autoCapitalize="sentences"
              multiline
              error={!isNotesValid ? t('recipes.notesError') : undefined}
            />

            <View style={styles.field}>
              <SectionHeader title={t('recipes.ingredientsTitle')} />
              {ingredients.length > 0 ? (
                <View>
                  {ingredients.map((ingredient, index) => (
                    <Animated.View
                      key={ingredient.id}
                      entering={ready ? FadeInDown.duration(Duration.base).reduceMotion(ReduceMotion.System) : undefined}
                      exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                      layout={LinearTransition.duration(Duration.base).reduceMotion(ReduceMotion.System)}>
                      <IngredientRow
                        ingredient={ingredient}
                        onRemove={() => removeIngredient(ingredient.id)}
                        divider={index < ingredients.length - 1}
                      />
                    </Animated.View>
                  ))}
                </View>
              ) : (
                <DashedNote label={t('recipes.emptyIngredients')} />
              )}
              {ingredients.length >= 50 ? (
                <ThemedText type="caption" themeColor="textSecondary">
                  {t('recipes.ingredientsLimitReached')}
                </ThemedText>
              ) : (
                <Button variant="soft" fullWidth onPress={goToAddIngredient}>
                  {t('recipes.addIngredientButton')}
                </Button>
              )}
            </View>

            {ingredients.length > 0 ? (
              <View style={styles.summary}>
                <View style={styles.summaryBlock}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {t('recipes.totalLabel')}
                  </ThemedText>
                  <ThemedText type="headline" numeric>
                    {Math.round(totalCalories)} {t('common.kcal')}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {roundForDisplay(totals.protein)} {t('common.grams')} {t('today.proteinShort')} ·{' '}
                    {roundForDisplay(totals.carbs)} {t('common.grams')} {t('today.carbsShort')} ·{' '}
                    {roundForDisplay(totals.fat)} {t('common.grams')} {t('today.fatShort')}
                  </ThemedText>
                </View>
                <View style={styles.summaryBlock}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {t('recipes.perServingLabel')}
                  </ThemedText>
                  <ThemedText type="headline" numeric>
                    {Math.round(perServingValues.calories)} {t('common.kcal')}
                  </ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {roundForDisplay(perServingValues.protein)} {t('common.grams')} {t('today.proteinShort')} ·{' '}
                    {roundForDisplay(perServingValues.carbs)} {t('common.grams')} {t('today.carbsShort')} ·{' '}
                    {roundForDisplay(perServingValues.fat)} {t('common.grams')} {t('today.fatShort')}
                  </ThemedText>
                </View>
              </View>
            ) : null}

            {activeMutation.error ? (
              <ThemedText type="small" themeColor="danger">
                {activeMutation.error instanceof AppError ? t(activeMutation.error.i18nKey) : t('common.genericError')}
              </ThemedText>
            ) : null}

            <Button variant="primary" size="md" fullWidth disabled={!isValid} loading={activeMutation.isPending} onPress={handleSubmit}>
              {isEditing ? t('settings.saveChanges') : t('common.save')}
            </Button>

            {isEditing ? (
              <>
                <ListRow
                  title={t('recipes.portionsLabel')}
                  action={
                    <Stepper
                      display={String(portions)}
                      onDecrement={() => setPortions((prev) => stepValue(prev, -PORTIONS_STEP, MIN_PORTIONS, MAX_PORTIONS))}
                      onIncrement={() => setPortions((prev) => stepValue(prev, PORTIONS_STEP, MIN_PORTIONS, MAX_PORTIONS))}
                      decrementLabel={t('common.decrease')}
                      incrementLabel={t('common.increase')}
                    />
                  }
                />
                <Button variant="soft" fullWidth onPress={handleAddToLog}>
                  {t('recipes.addToLogButton')}
                </Button>

                <Button variant="danger" fullWidth disabled={deleting} onPress={handleDeletePress}>
                  {deleting ? '...' : t('recipes.deleteRecipeButton')}
                </Button>
              </>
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
  field: {
    gap: Spacing.two,
  },
  ingredientQuantityField: {
    paddingBottom: Spacing.three,
  },
  summary: {
    flexDirection: 'row',
    gap: Layout.cardGap,
  },
  summaryBlock: {
    flex: 1,
    gap: Spacing.half,
  },
});

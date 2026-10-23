import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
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
import { useConfirmAction } from '@/hooks/use-confirm-action';
import { AppError } from '@/lib/app-error';
import { getLocalDateString } from '@/lib/date';
import { useIsOnline } from '@/lib/network';

const MIN_PORTIONS = 0.5;
const MAX_PORTIONS = 10;
const PORTIONS_STEP = 0.5;

function roundForDisplay(value: number): number {
  return Math.round(value * 10) / 10;
}

function IngredientRow({ ingredient, onRemove }: { ingredient: RecipeIngredient; onRemove: () => void }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [quantityText, setQuantityText] = useState(String(ingredient.unit === 'g' ? ingredient.grams : ingredient.pieces));
  const { armed, press: pressRemove } = useConfirmAction(onRemove);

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

  return (
    <View style={styles.ingredientWrapper}>
      <Pressable onPress={() => setEditing((prev) => !prev)} style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundElement" style={styles.ingredientRow}>
          <View style={styles.ingredientInfo}>
            <ThemedText type="smallBold">{ingredient.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {quantityLabel}
            </ThemedText>
          </View>
          <Pressable onPress={pressRemove} hitSlop={8} accessibilityLabel={t('recipes.removeIngredientAction')}>
            <ThemedText type="small" style={armed ? styles.confirmText : undefined}>
              {armed ? t('settings.confirm') : t('common.delete')}
            </ThemedText>
          </Pressable>
        </ThemedView>
      </Pressable>
      {editing ? (
        <NumberField
          label={ingredient.unit === 'g' ? t('recipes.gramsLabel') : t('recipes.piecesLabel')}
          value={quantityText}
          onChangeText={commitQuantity}
          suffix={ingredient.unit === 'g' ? t('common.grams') : undefined}
          style={styles.ingredientQuantityField}
        />
      ) : null}
    </View>
  );
}

export default function RecipeEditScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const isOnline = useIsOnline();
  const draft = useRecipeDraft();
  const { addRecipe, updateRecipe, deleteRecipe } = useRecipes();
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

  const activeMutation = isEditing ? updateRecipe : addRecipe;

  function handleSubmit() {
    if (!draft || !isValid) {
      return;
    }
    const payload = buildRecipePayload({ name, servings, notes, ingredients });
    function onSaved() {
      clearDraft();
      router.back();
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
    deleteRecipe.mutate(draft.editingId, isOnline ? { onSuccess: () => { clearDraft(); router.back(); } } : undefined);
    if (!isOnline) {
      clearDraft();
      router.back();
    }
  }

  const { armed: deleteArmed, press: handleDeletePress } = useConfirmAction(performDelete);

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

  function adjustPortions(delta: number) {
    setPortions((prev) => Math.min(MAX_PORTIONS, Math.max(MIN_PORTIONS, roundForDisplay(prev + delta))));
  }

  if (!draft) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Stack.Screen options={{ title: t('recipes.createTitle') }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Stack.Screen options={{ title: isEditing ? t('recipes.editTitle') : t('recipes.createTitle') }} />
      <ScrollView contentContainerStyle={styles.content}>
        <AuthField
          label={t('recipes.nameLabel')}
          value={name}
          onChangeText={(value) => updateDraft({ name: value })}
          placeholder={t('recipes.namePlaceholder')}
          autoCapitalize="sentences"
          error={name.length > 0 && !isNameValid ? t('recipes.nameError') : undefined}
        />

        <View style={styles.field}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('recipes.servingsLabel')}
          </ThemedText>
          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => updateDraft({ servings: Math.max(1, servings - 1) })}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                <ThemedText type="smallBold">−</ThemedText>
              </ThemedView>
            </Pressable>
            <ThemedText type="smallBold" style={styles.stepperValue}>
              {servings}
            </ThemedText>
            <Pressable
              onPress={() => updateDraft({ servings: Math.min(50, servings + 1) })}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                <ThemedText type="smallBold">+</ThemedText>
              </ThemedView>
            </Pressable>
          </View>
        </View>

        <AuthField
          label={t('recipes.notesLabel')}
          value={notes}
          onChangeText={(value) => updateDraft({ notes: value })}
          placeholder={t('recipes.notesPlaceholder')}
          autoCapitalize="sentences"
          multiline
          error={!isNotesValid ? t('recipes.notesError') : undefined}
        />

        <View style={styles.field}>
          <ThemedText type="subtitle">{t('recipes.ingredientsTitle')}</ThemedText>
          {ingredients.map((ingredient) => (
            <IngredientRow key={ingredient.id} ingredient={ingredient} onRemove={() => removeIngredient(ingredient.id)} />
          ))}
          {ingredients.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('recipes.emptyIngredients')}
            </ThemedText>
          ) : null}
          {ingredients.length >= 50 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('recipes.ingredientsLimitReached')}
            </ThemedText>
          ) : (
            <Pressable onPress={goToAddIngredient} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundElement" style={styles.addIngredientButton}>
                <ThemedText type="smallBold">{t('recipes.addIngredientButton')}</ThemedText>
              </ThemedView>
            </Pressable>
          )}
        </View>

        {ingredients.length > 0 ? (
          <View style={styles.summary}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('recipes.totalLabel')}: {Math.round(ingredientsTotalCalories(ingredients))} {t('common.kcal')} ·{' '}
              {roundForDisplay(totals.protein)} {t('common.grams')} {t('today.proteinShort')} ·{' '}
              {roundForDisplay(totals.carbs)} {t('common.grams')} {t('today.carbsShort')} ·{' '}
              {roundForDisplay(totals.fat)} {t('common.grams')} {t('today.fatShort')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('recipes.perServingLabel')}: {Math.round(perServingValues.calories)} {t('common.kcal')} ·{' '}
              {roundForDisplay(perServingValues.protein)} {t('common.grams')} {t('today.proteinShort')} ·{' '}
              {roundForDisplay(perServingValues.carbs)} {t('common.grams')} {t('today.carbsShort')} ·{' '}
              {roundForDisplay(perServingValues.fat)} {t('common.grams')} {t('today.fatShort')}
            </ThemedText>
          </View>
        ) : null}

        {activeMutation.error ? (
          <ThemedText type="small" style={styles.error}>
            {activeMutation.error instanceof AppError ? t(activeMutation.error.i18nKey) : t('common.genericError')}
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
              {activeMutation.isPending ? '...' : isEditing ? t('settings.saveChanges') : t('common.save')}
            </ThemedText>
          </ThemedView>
        </Pressable>

        {isEditing ? (
          <>
            <View style={styles.field}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('recipes.portionsLabel')}
              </ThemedText>
              <View style={styles.stepperRow}>
                <Pressable onPress={() => adjustPortions(-PORTIONS_STEP)} style={({ pressed }) => pressed && styles.pressed}>
                  <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                    <ThemedText type="smallBold">−</ThemedText>
                  </ThemedView>
                </Pressable>
                <ThemedText type="smallBold" style={styles.stepperValue}>
                  {portions}
                </ThemedText>
                <Pressable onPress={() => adjustPortions(PORTIONS_STEP)} style={({ pressed }) => pressed && styles.pressed}>
                  <ThemedView type="backgroundSelected" style={styles.stepperButton}>
                    <ThemedText type="smallBold">+</ThemedText>
                  </ThemedView>
                </Pressable>
              </View>
            </View>
            <Pressable onPress={handleAddToLog} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundElement" style={styles.button}>
                <ThemedText type="smallBold">{t('recipes.addToLogButton')}</ThemedText>
              </ThemedView>
            </Pressable>

            <Pressable onPress={handleDeletePress} disabled={deleting} style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView type="backgroundElement" style={[styles.button, deleting && styles.disabled]}>
                <ThemedText type="smallBold" style={styles.deleteText}>
                  {deleting ? '...' : deleteArmed ? t('settings.confirm') : t('recipes.deleteRecipeButton')}
                </ThemedText>
              </ThemedView>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function ingredientsTotalCalories(ingredients: RecipeIngredient[]): number {
  return ingredients.reduce((sum, ingredient) => sum + ingredientNutrition(ingredient).calories, 0);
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
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  stepperButton: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    minWidth: Spacing.six,
    alignItems: 'center',
  },
  stepperValue: {
    minWidth: Spacing.six,
    textAlign: 'center',
  },
  ingredientWrapper: {
    gap: Spacing.one,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  ingredientInfo: {
    flex: 1,
    gap: Spacing.half,
  },
  ingredientQuantityField: {
    marginLeft: Spacing.three,
  },
  addIngredientButton: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  summary: {
    gap: Spacing.one,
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
  error: {
    color: '#E5484D',
  },
  deleteText: {
    color: '#E5484D',
  },
  confirmText: {
    color: '#E5484D',
  },
});

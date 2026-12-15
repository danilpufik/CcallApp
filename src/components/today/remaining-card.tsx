import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card, PressableScale, SectionHeader, Skeleton } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { defaultMealTypeForHour } from '@/features/food-log/default-meal';
import type { RemainingCandidate } from '@/features/remaining-suggestions/remaining-suggestions';
import { useRemainingSuggestions } from '@/features/remaining-suggestions/use-remaining-suggestions';
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format-number';

const SKELETON_HEIGHT = 140;

function buildAddFoodLogParams(candidate: RemainingCandidate, date: string) {
  const mealType = defaultMealTypeForHour(new Date().getHours());
  // Mirrors food-search.tsx's own handleSelectSaved/handleSelectRecipe/
  // handleSelectRecent: a saved food is per-100g (add-food-log.tsx then
  // shows the quantity field, defaulted to 100g); a recipe/recent entry is
  // a fixed, already-portioned amount (no quantity field).
  if (candidate.kind === 'saved-food') {
    return {
      date,
      mealType,
      name: candidate.name,
      caloriesPer100g: String(candidate.kcal),
      proteinPer100g: String(candidate.proteinG),
      carbsPer100g: String(candidate.carbsG),
      fatPer100g: String(candidate.fatG),
    };
  }
  return {
    date,
    mealType,
    name: candidate.name,
    calories: String(candidate.kcal),
    protein: String(candidate.proteinG),
    carbs: String(candidate.carbsG),
    fat: String(candidate.fatG),
  };
}

function SuggestionRow({ candidate, onPress }: { candidate: RemainingCandidate; onPress: () => void }) {
  const { t, i18n } = useTranslation();
  const proteinRounded = Math.round(candidate.proteinG);
  const rightText = `${formatNumber(candidate.kcal, i18n.language)} ${t('common.kcal')} · ${formatNumber(proteinRounded, i18n.language)} ${t('today.proteinShort')}${t('common.grams')}`;
  const accessibilityLabel = `${candidate.name}, ${candidate.portionLabel}, ${formatNumber(candidate.kcal, i18n.language)} ${t('common.kcal')}, ${t('settings.protein')} ${formatNumber(proteinRounded, i18n.language)} ${t('common.grams')}`;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowTexts}>
        <ThemedText type="default" numberOfLines={1}>
          {candidate.name}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
          {candidate.portionLabel}
        </ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary" numeric>
        {rightText}
      </ThemedText>
    </PressableScale>
  );
}

/** "What to add to close out today's remaining calories/protein" — sits on
 * the "Today" screen, below the calorie/macro hero card. Only meaningful
 * for today's own date (see `useRemainingSuggestions`'s `isToday` gate) —
 * hidden entirely on any other day, on load error, or once there's nothing
 * left worth suggesting. Tapping a row only navigates to add-food-log with
 * the candidate pre-filled; nothing is logged without the user's own
 * confirmation there. */
export function RemainingCard({ date }: { date: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const isToday = date === getLocalDateString();
  const { isLoading, isUnavailable, remaining, suggestions, hasAnyCandidates } = useRemainingSuggestions(date, isToday);

  if (!isToday) {
    return null;
  }
  if (isLoading) {
    return <Skeleton height={SKELETON_HEIGHT} />;
  }
  if (isUnavailable || remaining === null) {
    return null;
  }

  const showEmptyState = suggestions.length === 0 && !hasAnyCandidates && remaining.kcal >= 120;
  if (suggestions.length === 0 && !showEmptyState) {
    return null;
  }

  function handleSelect(candidate: RemainingCandidate) {
    router.push({ pathname: '/add-food-log', params: buildAddFoodLogParams(candidate, date) });
  }

  function handleGoToSavedFoods() {
    router.push({ pathname: '/food-search', params: { date, tab: 'saved' } });
  }

  return (
    <Card padded="large" style={styles.card}>
      <View style={styles.header}>
        <SectionHeader title={t('remainingSuggestions.title')} />
        <ThemedText type="small" themeColor="textSecondary">
          {t('remainingSuggestions.subtitle', { kcal: Math.round(remaining.kcal), protein: Math.max(0, Math.round(remaining.proteinG)) })}
        </ThemedText>
      </View>

      {showEmptyState ? (
        <PressableScale onPress={handleGoToSavedFoods} accessibilityRole="button" style={({ pressed }) => [styles.emptyRow, pressed && styles.pressed]}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('remainingSuggestions.emptyStateText')}
          </ThemedText>
        </PressableScale>
      ) : (
        <View>
          {suggestions.map((candidate, index) => (
            <View key={candidate.id} style={index > 0 ? [styles.rowDivider, { borderTopColor: theme.border }] : undefined}>
              <SuggestionRow candidate={candidate} onPress={() => handleSelect(candidate)} />
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.half,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: Layout.minTouch,
    paddingVertical: Spacing.two,
  },
  rowTexts: {
    flex: 1,
    gap: Spacing.half,
  },
  emptyRow: {
    minHeight: Layout.minTouch,
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PressableScale, SectionHeader, Skeleton } from '@/components/ui';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { defaultMealTypeForHour } from '@/features/food-log/default-meal';
import type { RemainingCandidate } from '@/features/remaining-suggestions/remaining-suggestions';
import { useRemainingSuggestions } from '@/features/remaining-suggestions/use-remaining-suggestions';
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateString } from '@/lib/date';
import { formatNumber } from '@/lib/format-number';

const SKELETON_HEIGHT = 200;
const TILE_ICON_SIZE = 34;
const MAX_FONT_SCALE = 1.2;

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

function RemainingTile({ label, value, unit }: { label: string; value: number; unit: string }) {
  const theme = useTheme();
  const { i18n } = useTranslation();

  return (
    <View style={[styles.tile, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label}
      </ThemedText>
      <View style={styles.tileValueRow}>
        <ThemedText numeric style={styles.tileValue} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {formatNumber(value, i18n.language)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {unit}
        </ThemedText>
      </View>
    </View>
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
    <View style={styles.card}>
      <SectionHeader title={t('remainingSuggestions.title')} variant="eyebrow" />

      <View style={styles.tilesRow}>
        <RemainingTile label={t('remainingSuggestions.leftLabel')} value={Math.max(0, Math.round(remaining.kcal))} unit={t('common.kcal')} />
        <RemainingTile label={t('remainingSuggestions.proteinNeededLabel')} value={Math.max(0, Math.round(remaining.proteinG))} unit={t('common.grams')} />
      </View>

      {showEmptyState ? (
        <PressableScale
          onPress={handleGoToSavedFoods}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.emptyCard,
            { borderColor: `${theme.primary}66`, backgroundColor: `${theme.primarySoft}40` },
            pressed && styles.pressed,
          ]}>
          <View style={[styles.emptyIconTile, { backgroundColor: theme.primarySoft }]}>
            <SymbolView name={{ ios: 'star', android: 'star', web: 'star' }} size={18} tintColor={theme.onPrimarySoft} />
          </View>
          <ThemedText type="small" style={styles.emptyText}>
            {t('remainingSuggestions.emptyStateText')}
          </ThemedText>
          <View style={styles.emptyAction}>
            <ThemedText type="smallBold" themeColor="primary">
              {t('remainingSuggestions.emptyStateAction')}
            </ThemedText>
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={13} tintColor={theme.primary} />
          </View>
        </PressableScale>
      ) : suggestions.length > 0 ? (
        <View style={[styles.listCard, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
          {suggestions.map((candidate, index) => (
            <View key={candidate.id} style={index > 0 ? [styles.rowDivider, { borderTopColor: theme.border }] : undefined}>
              <SuggestionRow candidate={candidate} onPress={() => handleSelect(candidate)} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  tilesRow: {
    flexDirection: 'row',
    gap: Spacing.two + 2,
  },
  tile: {
    flex: 1,
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: 12,
  },
  tileValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.one,
  },
  tileValue: {
    fontSize: 22,
    lineHeight: 28,
    ...interFont(600),
  },
  listCard: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.three,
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
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 56,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.xl,
    padding: 14,
  },
  emptyIconTile: {
    width: TILE_ICON_SIZE,
    height: TILE_ICON_SIZE,
    flexShrink: 0,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
  },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.7,
  },
});

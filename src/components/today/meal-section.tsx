import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PressableScale } from '@/components/ui';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { resolveMealAppearance } from '@/features/food-log/meal-appearance';
import type { FoodLog, MealType } from '@/features/food-log/use-today-food-logs';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';
import { formatNumber } from '@/lib/format-number';

const ICON_CIRCLE_SIZE = 42;
const ICON_GLYPH_SIZE = 20;
// Icon circle width + the gap after it — food rows indent to here so their
// text lines up with the header's caps title, not the icon.
const ROW_INDENT = 56;
const PILL_HEIGHT = 38;
const DASHED_HEIGHT = 44;
const PILL_HIT_SLOP = Math.ceil((Layout.minTouch - PILL_HEIGHT) / 2);

type MealSectionProps = {
  meal: MealType;
  label: string;
  entries: FoodLog[];
  calories: number;
  language: string;
  onAdd: () => void;
  onOpenTemplates: () => void;
  onSaveTemplate: () => void;
  /** The meal's own food rows (already animated/keyed by the caller) —
   * this component only supplies the indented container around them. */
  children?: ReactNode;
};

/**
 * One "Сніданок / Обід / Вечеря / Перекус" block on "Сьогодні": an
 * icon-circle + rose caps header, the meal's kcal total when it has
 * entries, its rows (via `children`), and a row of pill/chip actions.
 * Purely presentational — `index.tsx` keeps all data, mutations, and the
 * per-row animated-entry wiring. */
export function MealSection({ meal, label, entries, calories, language, onAdd, onOpenTemplates, onSaveTemplate, children }: MealSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const appearance = resolveMealAppearance(meal);
  const hasEntries = entries.length > 0;
  const addLabel = t('today.mealAddAccessibilityLabel', { meal: label });

  function handleAdd() {
    haptic.selection();
    onAdd();
  }

  function handleOpenTemplates() {
    haptic.selection();
    onOpenTemplates();
  }

  function handleSaveTemplate() {
    haptic.selection();
    onSaveTemplate();
  }

  return (
    <View style={[styles.section, { borderBottomColor: theme.border }]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconCircle, { backgroundColor: theme[appearance.softToken] }]}>
          <SymbolView name={appearance.icon} size={ICON_GLYPH_SIZE} tintColor={theme[appearance.onSoftToken]} />
        </View>
        <View style={styles.titleBlock}>
          <ThemedText type="label" themeColor="onPrimarySoft" style={styles.capsTitle} numberOfLines={1}>
            {label.toLocaleUpperCase(language)}
          </ThemedText>
          {hasEntries ? null : (
            <ThemedText type="caption" themeColor="textSecondary" style={styles.subtitle} numberOfLines={1}>
              {t('today.mealEmpty')}
            </ThemedText>
          )}
        </View>
        {hasEntries ? (
          <View style={styles.caloriesBlock}>
            <ThemedText type="default" numeric numberOfLines={1} style={styles.caloriesValue} maxFontSizeMultiplier={1.2}>
              {formatNumber(calories, language)}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {t('common.kcal')}
            </ThemedText>
          </View>
        ) : null}
      </View>

      {hasEntries ? <View style={styles.rowsIndent}>{children}</View> : null}

      <View style={styles.actionsRow}>
        {hasEntries ? (
          <PressableScale
            onPress={handleAdd}
            hitSlop={PILL_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            style={({ pressed }) => [
              styles.pill,
              { backgroundColor: theme.primarySoft, borderColor: `${theme.primary}66` },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" themeColor="onPrimarySoft">
              {`+ ${t('today.mealAddChip')}`}
            </ThemedText>
          </PressableScale>
        ) : (
          <PressableScale
            onPress={handleAdd}
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            style={({ pressed }) => [styles.dashedButton, { borderColor: `${theme.primary}73` }, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="primary">
              {`+ ${t('today.mealAddDish')}`}
            </ThemedText>
          </PressableScale>
        )}

        <PressableScale
          onPress={handleOpenTemplates}
          hitSlop={PILL_HIT_SLOP}
          accessibilityRole="button"
          style={({ pressed }) => [styles.chip, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && styles.pressed]}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {t('today.mealTemplateChip')}
          </ThemedText>
        </PressableScale>

        {hasEntries ? (
          <PressableScale
            onPress={handleSaveTemplate}
            hitSlop={PILL_HIT_SLOP}
            accessibilityRole="button"
            style={({ pressed }) => [styles.chip, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              {t('mealTemplates.saveAsTemplateAction')}
            </ThemedText>
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: 18,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconCircle: {
    width: ICON_CIRCLE_SIZE,
    height: ICON_CIRCLE_SIZE,
    flexShrink: 0,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  capsTitle: {
    letterSpacing: 0.8,
  },
  subtitle: {
    marginTop: 1,
  },
  caloriesBlock: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  caloriesValue: {
    fontSize: 20,
    letterSpacing: -0.3,
    ...interFont(600),
  },
  rowsIndent: {
    marginLeft: ROW_INDENT,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginLeft: ROW_INDENT,
  },
  pill: {
    height: PILL_HEIGHT,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Layout.cardPadding,
  },
  chip: {
    height: PILL_HEIGHT,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Layout.cardPadding,
  },
  dashedButton: {
    flex: 1,
    height: DASHED_HEIGHT,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Layout.cardPadding,
  },
  pressed: {
    opacity: 0.7,
  },
});

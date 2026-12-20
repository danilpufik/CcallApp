import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { useProfile } from '@/features/profile/use-profile';
import { buildWaterSegments } from '@/features/water-log/water-segments';
import { buildWaterView } from '@/features/water-log/water-view';
import { useWaterLogs } from '@/features/water-log/use-water-logs';
import { useIsWaterLogSyncing } from '@/features/water-log/water-log-mutations';
import { useTheme } from '@/hooks/use-theme';
import { formatCompactDecimal } from '@/lib/format-number';
import { mlToFlOz } from '@/lib/units';

const LITERS_THRESHOLD_ML = 1000;
const ICON_TILE_SIZE = 34;
const ICON_GLYPH_SIZE = 18;
const SEGMENT_HEIGHT = 10;
const MAX_FONT_SCALE = 1.2;

type WaterRowProps = {
  date: string;
};

function WaterSegment({ fraction, trackColor, fillColor }: { fraction: number; trackColor: string; fillColor: string }) {
  return (
    <View style={[styles.segment, { backgroundColor: trackColor }]}>
      <View style={[styles.segmentFill, { width: `${fraction * 100}%`, backgroundColor: fillColor }]} />
    </View>
  );
}

/** A "Вода" hairline card on "Сьогодні" — icon + title + consumed/goal on
 * top, a row of equal-width "glass" segments below, and a quick-add button
 * at the bottom. Same data/mutations as the old flat row, just restyled. */
export function WaterRow({ date }: WaterRowProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const profileQuery = useProfile();
  const { data: entries, isLoading, error, fetchStatus, addWaterLog } = useWaterLogs(date);

  // Called unconditionally regardless of whether the profile has loaded yet
  // (an empty userId just means the scope id never matches anything pending).
  const isSyncing = useIsWaterLogSyncing(profileQuery.data?.id ?? '', date);

  // A failure here (e.g. the migration hasn't been applied yet, so the
  // table doesn't exist) must not block the rest of the "Today" screen —
  // this row shows its own soft fallback instead of bubbling the error up.
  const isUnavailable = !!error || (fetchStatus === 'paused' && entries === undefined);

  if (isLoading || !profileQuery.data) {
    return null;
  }

  if (isUnavailable) {
    return (
      <ThemedText type="caption" themeColor="textSecondary">
        {t('water.unavailable')}
      </ThemedText>
    );
  }

  const view = buildWaterView(profileQuery.data, entries ?? []);
  // A long ml goal ("3650 мл") reads better in liters once it crosses 1 L —
  // display only, buildWaterView's own ml math is untouched.
  const useLiters = !view.isImperial && view.goalDisplay >= LITERS_THRESHOLD_ML;
  // The quick-add button (and the segment legend below) always name their
  // amount in the raw unit ("+ 250 мл") even when the row's own totals above
  // switch to liters.
  const rawUnitLabel = view.unitLabel === 'ml' ? t('common.ml') : view.unitLabel;
  const unitLabel = useLiters ? t('common.liters') : rawUnitLabel;
  const consumedText = useLiters ? formatCompactDecimal(view.consumedDisplay / 1000, i18n.language, 2) : view.consumedDisplay;
  const goalText = useLiters ? formatCompactDecimal(view.goalDisplay / 1000, i18n.language, 2) : view.goalDisplay;
  const firstQuickAmount = view.quickAmounts[0];

  const formatMlForDisplay = (ml: number) => {
    if (view.isImperial) {
      return Math.round(mlToFlOz(ml));
    }
    if (useLiters) {
      return formatCompactDecimal(ml / 1000, i18n.language, 2);
    }
    return Math.round(ml);
  };

  const segments = firstQuickAmount
    ? buildWaterSegments({ totalMl: view.totalMl, goalMl: view.goalMl, stepMl: firstQuickAmount.amountMl })
    : null;

  const progressPercent = view.goalMl > 0 ? Math.round(Math.min(1, Math.max(0, view.totalMl / view.goalMl)) * 100) : 0;

  return (
    <ThemedView type="backgroundElement" style={[styles.card, { borderColor: theme.border }]}>
      <Pressable
        onPress={() => router.push({ pathname: '/water-add', params: { date } })}
        accessibilityRole="button"
        accessibilityLabel={t('water.openDetails')}
        style={({ pressed }) => [styles.headerRow, pressed && styles.pressed]}>
        <View style={[styles.iconTile, { backgroundColor: theme.proteinSoft }]}>
          <SymbolView name={{ ios: 'drop', android: 'water_drop', web: 'water_drop' }} size={ICON_GLYPH_SIZE} tintColor={theme.onProteinSoft} />
        </View>
        <ThemedText style={styles.title} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t('water.title')}
        </ThemedText>
        <View style={styles.valueBlock}>
          <ThemedText numeric style={styles.consumedNumber} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {consumedText}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numeric maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {` / ${goalText} ${unitLabel}`}
          </ThemedText>
        </View>
      </Pressable>

      {segments && segments.count > 0 ? (
        <View
          style={styles.segmentsRow}
          accessible
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: progressPercent }}>
          {segments.fractions.map((fraction, index) => (
            <WaterSegment key={index} fraction={fraction} trackColor={`${theme.protein}2E`} fillColor={theme.protein} />
          ))}
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <ThemedText
          type="caption"
          themeColor={segments?.goalReached && !isSyncing ? 'protein' : 'textSecondary'}
          numberOfLines={1}
          style={segments?.goalReached && !isSyncing && styles.goalReachedText}
          maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {isSyncing
            ? t('sync.notSynced')
            : segments?.goalReached
              ? t('water.goalReached')
              : view.totalMl === 0 && firstQuickAmount
                ? t('water.segmentLegend', { value: firstQuickAmount.displayValue, unit: rawUnitLabel })
                : segments
                  ? t('water.remainingToGoal', { value: formatMlForDisplay(segments.remainingMl), unit: unitLabel })
                  : null}
        </ThemedText>
        {firstQuickAmount ? (
          <Button variant="soft" size="sm" onPress={() => addWaterLog.mutate(firstQuickAmount.amountMl)}>
            {t('water.quickAdd', { value: firstQuickAmount.displayValue, unit: rawUnitLabel })}
          </Button>
        ) : null}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: Layout.cardPadding,
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: Layout.minTouch,
  },
  pressed: {
    opacity: 0.7,
  },
  iconTile: {
    width: ICON_TILE_SIZE,
    height: ICON_TILE_SIZE,
    flexShrink: 0,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    ...interFont(600),
  },
  valueBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexShrink: 0,
  },
  consumedNumber: {
    fontSize: 17,
    lineHeight: 22,
    ...interFont(600),
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  segment: {
    flex: 1,
    height: SEGMENT_HEIGHT,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  segmentFill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  goalReachedText: {
    ...interFont(600),
  },
});

import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import type { MonthCalendar, MonthCalendarCell } from '@/features/profile/month-calendar';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format-number';

const GRID_COLUMNS = 7;
const CALENDAR_MAX_FONT_SCALE = 1.2;

// A fixed Monday-first reference week (2023-01-02 is a Monday) — only its
// weekday names are read, the actual dates are otherwise meaningless.
const WEEKDAY_REFERENCE_YEAR = 2023;
const WEEKDAY_REFERENCE_MONTH = 0; // January
const WEEKDAY_REFERENCE_DAY = 2;

function weekdayShortLabels(language: string): string[] {
  try {
    const formatter = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' });
    return Array.from({ length: GRID_COLUMNS }, (_, i) => {
      const date = new Date(Date.UTC(WEEKDAY_REFERENCE_YEAR, WEEKDAY_REFERENCE_MONTH, WEEKDAY_REFERENCE_DAY + i));
      return formatter.format(date).toLocaleUpperCase(language).slice(0, 2);
    });
  } catch {
    return ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  }
}

function monthLabel(year: number, month: number, language: string): string {
  try {
    const date = new Date(Date.UTC(year, month - 1, 1));
    return new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(date).toLocaleUpperCase(language);
  } catch {
    return String(month);
  }
}

function CalendarCell({ cell }: { cell: MonthCalendarCell | null }) {
  const theme = useTheme();

  if (cell === null) {
    return <View style={styles.cellOuter} />;
  }

  const fillColor = cell.status === 'logged' ? theme.primary : cell.status === 'empty' ? `${theme.textSecondary}14` : 'transparent';
  const textColor = cell.status === 'logged' ? theme.onPrimary : theme.textSecondary;

  return (
    <View style={[styles.cellOuter, { borderColor: cell.isToday ? theme.primary : 'transparent' }]}>
      <View style={[styles.cellInner, { backgroundColor: fillColor }]}>
        <ThemedText
          type="small"
          numeric
          maxFontSizeMultiplier={CALENDAR_MAX_FONT_SCALE}
          style={[cell.status === 'logged' && styles.cellTextBold, { color: textColor, opacity: cell.status === 'future' ? 0.45 : 1 }]}>
          {cell.day}
        </ThemedText>
      </View>
    </View>
  );
}

type MonthCalendarCardProps = {
  calendar: MonthCalendar;
  averageCalories: number | null;
  streakCount: number;
  showStreakChip: boolean;
  streakAccessibilityLabel: string;
  onStreakPress: () => void;
  language: string;
};

export function MonthCalendarCard({
  calendar,
  averageCalories,
  streakCount,
  showStreakChip,
  streakAccessibilityLabel,
  onStreakPress,
  language,
}: MonthCalendarCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  const weekdayLabels = useMemo(() => weekdayShortLabels(language), [language]);
  const title = useMemo(() => monthLabel(calendar.year, calendar.month, language), [calendar.year, calendar.month, language]);

  const rows = useMemo(() => {
    const padded: (MonthCalendarCell | null)[] = [...Array(calendar.leadingBlanks).fill(null), ...calendar.cells];
    while (padded.length % GRID_COLUMNS !== 0) {
      padded.push(null);
    }
    const chunked: (MonthCalendarCell | null)[][] = [];
    for (let i = 0; i < padded.length; i += GRID_COLUMNS) {
      chunked.push(padded.slice(i, i + GRID_COLUMNS));
    }
    return chunked;
  }, [calendar.leadingBlanks, calendar.cells]);

  return (
    <ThemedView type="backgroundElement" style={[styles.card, { borderColor: theme.border }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <ThemedText type="label" themeColor="textSecondary" style={styles.eyebrow}>
            {title}
          </ThemedText>
          <View style={styles.countRow}>
            <ThemedText type="subtitle" numeric>
              {formatNumber(calendar.loggedCount, language)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('profile.monthOf', { total: calendar.elapsedDays })}
            </ThemedText>
          </View>
        </View>
        {showStreakChip ? (
          <Pressable
            onPress={onStreakPress}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={streakAccessibilityLabel}
            style={({ pressed }) => [styles.streakChip, { backgroundColor: theme.primarySoft }, pressed && styles.pressed]}>
            <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} size={14} tintColor={theme.primary} />
            <ThemedText type="small" numberOfLines={1} style={{ color: theme.onPrimarySoft }}>
              {t('streak.daysCount', { count: streakCount })}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.weekdayRow}>
        {weekdayLabels.map((label, i) => (
          <ThemedText
            key={i}
            type="caption"
            themeColor="textSecondary"
            numberOfLines={1}
            maxFontSizeMultiplier={CALENDAR_MAX_FONT_SCALE}
            style={styles.weekdayLabel}>
            {label}
          </ThemedText>
        ))}
      </View>

      <View
        accessible
        accessibilityLabel={t('profile.monthGridAccessibilityLabel', { logged: calendar.loggedCount, total: calendar.elapsedDays })}
        style={styles.grid}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.gridRow}>
            {row.map((cell, cellIndex) => (
              <CalendarCell key={cell?.date ?? `blank-${cellIndex}`} cell={cell} />
            ))}
          </View>
        ))}
      </View>

      {calendar.loggedCount > 0 && averageCalories !== null ? (
        <View style={[styles.footer, { borderTopColor: theme.border }]}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('profile.monthAverageLabel')}
          </ThemedText>
          <ThemedText type="smallBold" numeric>
            {`${formatNumber(Math.round(averageCalories), language)} ${t('common.kcal')}`}
          </ThemedText>
        </View>
      ) : calendar.loggedCount === 0 ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.emptyHint}>
          {t('profile.monthEmptyHint')}
        </ThemedText>
      ) : null}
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerLeft: {
    flex: 1,
    gap: Spacing.half,
  },
  eyebrow: {
    letterSpacing: 0.6,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.one,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    flexShrink: 0,
    maxWidth: '55%',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    minHeight: Layout.minTouch,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
  },
  grid: {
    gap: Spacing.one,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  cellOuter: {
    flex: 1,
    aspectRatio: 1,
    padding: 2,
    borderRadius: Radius.md + 2,
    borderWidth: 1.5,
  },
  cellInner: {
    flex: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellTextBold: {
    ...interFont(600),
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: Spacing.three,
  },
  emptyHint: {
    textAlign: 'center',
  },
});

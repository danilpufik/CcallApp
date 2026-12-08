import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { weekdayShort } from '@/lib/chart-geometry';
import { formatLongDate } from '@/lib/date';

type WeekStripProps = {
  dates: string[];
  selectedDate: string;
  today: string;
  recordsByDay: Record<string, boolean>;
  language: string;
  onSelectDate: (date: string) => void;
};

export function WeekStrip({ dates, selectedDate, today, recordsByDay, language, onSelectDate }: WeekStripProps) {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      {dates.map((date) => {
        const isSelected = date === selectedDate;
        const isToday = date === today;
        const isFuture = date > today;
        const dayNumber = Number(date.split('-')[2]);
        const weekdayLabel = weekdayShort(date, language) ?? '';
        const hasRecords = recordsByDay[date] ?? false;
        const numberColor = isSelected ? 'onPrimarySoft' : isToday ? 'primary' : 'text';

        return (
          <Pressable
            key={date}
            disabled={isFuture}
            onPress={() => onSelectDate(date)}
            hitSlop={2}
            accessibilityRole="button"
            accessibilityLabel={formatLongDate(date, language)}
            accessibilityState={{ selected: isSelected, disabled: isFuture }}
            style={[styles.day, isSelected && { backgroundColor: theme.primarySoft }, isFuture && styles.dayDisabled]}>
            <ThemedText type="caption" themeColor={isSelected ? 'onPrimarySoft' : 'textSecondary'}>
              {weekdayLabel}
            </ThemedText>
            <ThemedText type="default" numeric themeColor={numberColor}>
              {dayNumber}
            </ThemedText>
            <View style={[styles.dot, { backgroundColor: hasRecords ? theme.primary : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.half,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderRadius: Radius.md,
  },
  dayDisabled: {
    opacity: 0.4,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: Radius.pill,
    marginTop: Spacing.half,
  },
});

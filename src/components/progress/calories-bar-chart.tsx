import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Line, Rect, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { DashedNote } from '@/components/ui';
import { computeBarChart, weekdayShort } from '@/lib/chart-geometry';
import { formatChartLabel } from '@/lib/chart-label';
import { formatNumber } from '@/lib/format-number';
import { useTheme } from '@/hooks/use-theme';

type CaloriesBarChartPoint = {
  key: string;
  value: number;
};

type CaloriesBarChartProps = {
  points: CaloriesBarChartPoint[];
  target: number;
  language: string;
  accessibilityLabel: string;
};

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 150;
const PAD_X = 10;
const PAD_Y = 10;
const WEEKDAY_LABEL_MAX_POINTS = 7;

export function CaloriesBarChart({ points, target, language, accessibilityLabel }: CaloriesBarChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (points.length === 0) {
    return <DashedNote label={t('progress.noDataInPeriod')} />;
  }

  const values = points.map((point) => point.value);
  const { bars, targetY } = computeBarChart(values, target, { width: VIEW_WIDTH, height: VIEW_HEIGHT, padX: PAD_X, padY: PAD_Y });

  const weekdayLabels = points.length <= WEEKDAY_LABEL_MAX_POINTS ? points.map((point) => weekdayShort(point.key, language)) : null;
  const showWeekdayLabels = weekdayLabels !== null && weekdayLabels.every((label) => label !== null);

  return (
    <View>
      <View style={styles.labelRow}>
        <ThemedText type="caption" style={styles.boldLabel}>
          {t('progress.caloriesByDay')}
        </ThemedText>
        {target > 0 ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {t('progress.targetLabel', { value: formatNumber(target, language), unit: t('common.kcal') })}
          </ThemedText>
        ) : null}
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
        <Svg width="100%" height={VIEW_HEIGHT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
          {bars.map((bar, index) => (
            <Rect
              key={points[index].key}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              fill={bar.isOver ? theme.danger : theme.primary}
              rx={Math.min(6, bar.width / 2)}
            />
          ))}
          {targetY !== null ? (
            <Line x1={PAD_X} y1={targetY} x2={VIEW_WIDTH - PAD_X} y2={targetY} stroke={theme.chartTarget} strokeWidth={1.5} strokeDasharray="4 4" />
          ) : null}
        </Svg>
      </View>
      {showWeekdayLabels ? (
        <View style={styles.weekdayRow}>
          {weekdayLabels!.map((label, index) => (
            <ThemedText key={points[index].key} type="label" themeColor="textSecondary" style={styles.weekdayLabel} numberOfLines={1}>
              {label}
            </ThemedText>
          ))}
        </View>
      ) : (
        <View style={styles.labelRow}>
          <ThemedText type="caption" themeColor="textSecondary">
            {formatChartLabel(points[0].key)}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {formatChartLabel(points[points.length - 1].key)}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  boldLabel: {
    fontWeight: '600',
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
  },
});

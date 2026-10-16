import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Line, Rect, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatChartLabel } from '@/lib/chart-label';

type CaloriesBarChartPoint = {
  key: string;
  value: number;
};

type CaloriesBarChartProps = {
  points: CaloriesBarChartPoint[];
  target: number;
};

const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 120;
const PADDING = 10;

export function CaloriesBarChart({ points, target }: CaloriesBarChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (points.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.placeholder}>
        {t('progress.noDataInPeriod')}
      </ThemedText>
    );
  }

  const values = points.map((p) => p.value);
  const maxValue = Math.max(...values, target, 1);

  const plotWidth = VIEW_WIDTH - PADDING * 2;
  const plotHeight = VIEW_HEIGHT - PADDING * 2;
  const barSlot = plotWidth / points.length;
  const barWidth = Math.max(1, barSlot * 0.6);

  const targetY = target > 0 ? PADDING + plotHeight - (target / maxValue) * plotHeight : null;

  return (
    <View>
      <View style={styles.labelRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {Math.round(maxValue)} {t('common.kcal')}
        </ThemedText>
      </View>
      <Svg width="100%" height={VIEW_HEIGHT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        {points.map((point, index) => {
          const barHeight = Math.max(0, (point.value / maxValue) * plotHeight);
          const x = PADDING + index * barSlot + (barSlot - barWidth) / 2;
          const y = PADDING + plotHeight - barHeight;
          return <Rect key={point.key} x={x} y={y} width={barWidth} height={barHeight} fill={theme.chart1} rx={1} />;
        })}
        {targetY !== null ? (
          <Line
            x1={PADDING}
            y1={targetY}
            x2={VIEW_WIDTH - PADDING}
            y2={targetY}
            stroke={theme.chartTarget}
            strokeWidth={1.5}
            strokeDasharray="4,3"
          />
        ) : null}
      </Svg>
      <View style={styles.labelRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {formatChartLabel(points[0].key)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatChartLabel(points[points.length - 1].key)}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

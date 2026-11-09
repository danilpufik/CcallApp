import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Circle, Line, Polyline, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { DashedNote } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { computeLineChart } from '@/lib/chart-geometry';
import { formatChartLabel } from '@/lib/chart-label';
import { formatDecimal } from '@/lib/format-number';
import { useTheme } from '@/hooks/use-theme';

type WeightChartEntry = {
  date: string;
  /** Already converted to the display unit (kg or lb) — this component
   * never converts units itself. */
  value: number;
};

type WeightChartProps = {
  entries: WeightChartEntry[];
  goal?: number | null;
  unit: string;
  language: string;
  accessibilityLabel: string;
  /** A ready-made "Change: +1.6 kg" string — built by the screen (it has
   * the `language` this component doesn't need otherwise). `null`/omitted
   * hides the row entirely. */
  changeLabel?: string | null;
};

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 150;
const PAD_X = 20;
const PAD_Y = 16;
const LAST_POINT_RADIUS = 5;
const LAST_POINT_HALO_RADIUS = 9;

export function WeightChart({ entries, goal = null, unit, language, accessibilityLabel, changeLabel = null }: WeightChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (entries.length === 0) {
    return <DashedNote label={t('progress.noWeightEntries')} />;
  }

  if (entries.length === 1) {
    return <DashedNote label={t('progress.needMoreEntries')} />;
  }

  const values = entries.map((entry) => entry.value);
  const maxValue = Math.max(...values);
  const { points, goalY, gridYs } = computeLineChart(values, goal, {
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    padX: PAD_X,
    padY: PAD_Y,
  });
  const polylinePoints = points.map((point) => `${point.x},${point.y}`).join(' ');
  const lastPoint = points[points.length - 1];

  return (
    <View>
      <View style={styles.labelRow}>
        <ThemedText type="caption" themeColor="textSecondary" numeric>
          {formatDecimal(maxValue, language)} {unit}
        </ThemedText>
        {changeLabel ? (
          <ThemedText type="caption" themeColor="textSecondary" numeric>
            {changeLabel}
          </ThemedText>
        ) : null}
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
        <Svg width="100%" height={VIEW_HEIGHT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
          {gridYs.map((y) => (
            <Line key={y} x1={PAD_X} y1={y} x2={VIEW_WIDTH - PAD_X} y2={y} stroke={theme.border} strokeWidth={1} />
          ))}
          {goalY !== null ? (
            <Line
              x1={PAD_X}
              y1={goalY}
              x2={VIEW_WIDTH - PAD_X}
              y2={goalY}
              stroke={theme.chartTarget}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          ) : null}
          <Polyline
            points={polylinePoints}
            fill="none"
            stroke={theme.primary}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle cx={lastPoint.x} cy={lastPoint.y} r={LAST_POINT_HALO_RADIUS} fill={theme.primary} fillOpacity={0.18} />
          <Circle cx={lastPoint.x} cy={lastPoint.y} r={LAST_POINT_RADIUS} fill={theme.primary} />
        </Svg>
      </View>
      <View style={styles.labelRow}>
        <ThemedText type="caption" themeColor="textSecondary">
          {formatChartLabel(entries[0].date)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {formatChartLabel(entries[entries.length - 1].date)}
        </ThemedText>
      </View>
      {goal !== null ? (
        <View style={styles.legendRow}>
          <Svg width={16} height={2}>
            <Line x1={0} y1={1} x2={16} y2={1} stroke={theme.chartTarget} strokeWidth={1.5} strokeDasharray="4 4" />
          </Svg>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('progress.goalLegend', { value: formatDecimal(goal, language), unit })}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
});

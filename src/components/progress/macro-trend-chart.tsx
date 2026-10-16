import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Polyline, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type MacroTrendSeries = {
  key: string;
  protein: number;
  carbs: number;
  fat: number;
};

type MacroTrendChartProps = {
  points: MacroTrendSeries[];
};

const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 80;
const PADDING = 8;

function toPolyline(values: number[], min: number, range: number): string {
  return values
    .map((value, index) => {
      const x = PADDING + (values.length === 1 ? 0 : (index / (values.length - 1)) * (VIEW_WIDTH - PADDING * 2));
      const y = VIEW_HEIGHT - PADDING - ((value - min) / range) * (VIEW_HEIGHT - PADDING * 2);
      return `${x},${y}`;
    })
    .join(' ');
}

// A small, shared-axis trend line per macro (protein/carbs/fat) — deliberately
// simpler than CaloriesBarChart/WeightChart (no axis labels), since its job
// here is just "is this trending up or down", not precise readback.
export function MacroTrendChart({ points }: MacroTrendChartProps) {
  const theme = useTheme();

  if (points.length < 2) {
    return null;
  }

  const protein = points.map((p) => p.protein);
  const carbs = points.map((p) => p.carbs);
  const fat = points.map((p) => p.fat);
  const all = [...protein, ...carbs, ...fat];
  const min = Math.min(...all, 0);
  const max = Math.max(...all, 1);
  const range = max - min || 1;

  return (
    <View>
      <Svg width="100%" height={VIEW_HEIGHT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        <Polyline points={toPolyline(protein, min, range)} fill="none" stroke={theme.chart1} strokeWidth={2} />
        <Polyline points={toPolyline(carbs, min, range)} fill="none" stroke={theme.chart2} strokeWidth={2} />
        <Polyline points={toPolyline(fat, min, range)} fill="none" stroke={theme.chart3} strokeWidth={2} />
      </Svg>
      <View style={styles.legendRow}>
        <LegendItem color={theme.chart1} label="progress.macroProtein" />
        <LegendItem color={theme.chart2} label="progress.macroCarbs" />
        <LegendItem color={theme.chart3} label="progress.macroFat" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <ThemedText type="small" themeColor="textSecondary">
        {t(label)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  legendDot: {
    width: Spacing.two,
    height: Spacing.two,
    borderRadius: Spacing.two,
  },
});

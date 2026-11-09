import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Line, Polyline, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type MacroTrendSeries = {
  key: string;
  protein: number;
  carbs: number;
  fat: number;
};

type MacroTrendChartProps = {
  points: MacroTrendSeries[];
  accessibilityLabel: string;
};

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 110;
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
// here is just "is this trending up or down", not precise readback. Axis
// logic (min = min(all, 0), max = max(all, 1)) is unchanged from before D3.
export function MacroTrendChart({ points, accessibilityLabel }: MacroTrendChartProps) {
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

  const plotTop = PADDING;
  const plotBottom = VIEW_HEIGHT - PADDING;
  const gridYs = [0.25, 0.5, 0.75].map((fraction) => plotTop + fraction * (plotBottom - plotTop));

  return (
    <View>
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
        <Svg width="100%" height={VIEW_HEIGHT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
          {gridYs.map((y) => (
            <Line key={y} x1={PADDING} y1={y} x2={VIEW_WIDTH - PADDING} y2={y} stroke={theme.border} strokeWidth={1} />
          ))}
          <Polyline
            points={toPolyline(protein, min, range)}
            fill="none"
            stroke={theme.protein}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Polyline
            points={toPolyline(carbs, min, range)}
            fill="none"
            stroke={theme.carbs}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Polyline
            points={toPolyline(fat, min, range)}
            fill="none"
            stroke={theme.fat}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
      <View style={styles.legendRow}>
        <LegendItem color={theme.protein} labelKey="settings.protein" />
        <LegendItem color={theme.carbs} labelKey="settings.carbs" />
        <LegendItem color={theme.fat} labelKey="settings.fat" />
      </View>
    </View>
  );
}

function LegendItem({ color, labelKey }: { color: string; labelKey: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <ThemedText type="caption" themeColor="textSecondary">
        {t(labelKey)}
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
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
});

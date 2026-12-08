import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Line, Polyline, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Duration, resolveDuration, staggerDelay } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { MIN_CHART_WIDTH, polylineLength, resolveChartWidth } from '@/lib/chart-geometry';
import { useTheme } from '@/hooks/use-theme';

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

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

const VIEW_HEIGHT = 110;
const PADDING = 8;

function toPoints(values: number[], min: number, range: number, viewWidth: number): { x: number; y: number }[] {
  return values.map((value, index) => {
    const x = PADDING + (values.length === 1 ? 0 : (index / (values.length - 1)) * (viewWidth - PADDING * 2));
    const y = VIEW_HEIGHT - PADDING - ((value - min) / range) * (VIEW_HEIGHT - PADDING * 2);
    return { x, y };
  });
}

type AnimatedMacroLineProps = {
  points: { x: number; y: number }[];
  stroke: string;
  delayMs: number;
  reduceMotion: boolean;
};

/** Draws a single macro trend line left-to-right on first show/dataset
 * change, via a `strokeDasharray`/`strokeDashoffset` sized to the line's
 * own pixel length — same technique as WeightChart's line. */
function AnimatedMacroLine({ points, stroke, delayMs, reduceMotion }: AnimatedMacroLineProps) {
  const pointsStr = points.map((p) => `${p.x},${p.y}`).join(' ');
  const length = polylineLength(points);
  const progress = useSharedValue(0);

  useEffect(() => {
    const ms = resolveDuration(Duration.chart, reduceMotion);
    if (ms <= 0) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(withDelay(delayMs, withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) })));
  }, [pointsStr, length, delayMs, reduceMotion, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.get()),
  }));

  return (
    <AnimatedPolyline
      points={pointsStr}
      fill="none"
      stroke={stroke}
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={`${length} ${length}`}
      animatedProps={animatedProps}
    />
  );
}

// A small, shared-axis trend line per macro (protein/carbs/fat) — deliberately
// simpler than CaloriesBarChart/WeightChart (no axis labels), since its job
// here is just "is this trending up or down", not precise readback. Axis
// logic (min = min(all, 0), max = max(all, 1)) is unchanged from before D3.
export function MacroTrendChart({ points, accessibilityLabel }: MacroTrendChartProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [chartWidth, setChartWidth] = useState(MIN_CHART_WIDTH);

  function handleLayout(event: LayoutChangeEvent) {
    setChartWidth(resolveChartWidth(event.nativeEvent.layout.width));
  }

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
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} onLayout={handleLayout}>
        <Svg width={chartWidth} height={VIEW_HEIGHT} viewBox={`0 0 ${chartWidth} ${VIEW_HEIGHT}`}>
          {gridYs.map((y) => (
            <Line key={y} x1={PADDING} y1={y} x2={chartWidth - PADDING} y2={y} stroke={theme.border} strokeWidth={1} />
          ))}
          <AnimatedMacroLine points={toPoints(protein, min, range, chartWidth)} stroke={theme.protein} delayMs={staggerDelay(0, reduceMotion)} reduceMotion={reduceMotion} />
          <AnimatedMacroLine points={toPoints(carbs, min, range, chartWidth)} stroke={theme.carbs} delayMs={staggerDelay(1, reduceMotion)} reduceMotion={reduceMotion} />
          <AnimatedMacroLine points={toPoints(fat, min, range, chartWidth)} stroke={theme.fat} delayMs={staggerDelay(2, reduceMotion)} reduceMotion={reduceMotion} />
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

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Circle, Defs, Line, LinearGradient, Polygon, Polyline, Stop, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { DashedNote } from '@/components/ui';
import { Duration, resolveDuration } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { computeLineChart, MIN_CHART_WIDTH, polylineLength, resolveChartWidth } from '@/lib/chart-geometry';
import { formatChartLabel } from '@/lib/chart-label';
import { formatDecimal } from '@/lib/format-number';
import { useTheme } from '@/hooks/use-theme';

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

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
  /** Overrides the default (weight-specific) empty-state copy — e.g. the
   * body-measurements tab, which plots the same chart shape for a
   * different metric. */
  emptyLabel?: string;
  needMoreLabel?: string;
};

const VIEW_HEIGHT = 150;
const PAD_X = 20;
const PAD_Y = 16;
const LAST_POINT_RADIUS = 5;
const LAST_POINT_HALO_RADIUS = 9;

export function WeightChart({
  entries,
  goal = null,
  unit,
  language,
  accessibilityLabel,
  changeLabel = null,
  emptyLabel,
  needMoreLabel,
}: WeightChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const drawProgress = useSharedValue(0);
  const revealOpacity = useSharedValue(0);
  const haloScale = useSharedValue(1);
  const [chartWidth, setChartWidth] = useState(MIN_CHART_WIDTH);

  function handleLayout(event: LayoutChangeEvent) {
    setChartWidth(resolveChartWidth(event.nativeEvent.layout.width));
  }

  const hasChart = entries.length >= 2;
  const values = hasChart ? entries.map((entry) => entry.value) : [];
  const { points, goalY, gridYs } = hasChart
    ? computeLineChart(values, goal, { width: chartWidth, height: VIEW_HEIGHT, padX: PAD_X, padY: PAD_Y })
    : { points: [], goalY: null, gridYs: [] };
  const polylinePoints = points.map((point) => `${point.x},${point.y}`).join(' ');
  const length = polylineLength(points);

  useEffect(() => {
    const drawMs = resolveDuration(Duration.chart, reduceMotion);
    const revealMs = resolveDuration(Duration.fast, reduceMotion);
    haloScale.set(1);
    if (drawMs <= 0) {
      drawProgress.set(1);
      revealOpacity.set(1);
      return;
    }
    drawProgress.set(0);
    revealOpacity.set(0);
    drawProgress.set(withTiming(1, { duration: drawMs, easing: Easing.out(Easing.cubic) }));
    revealOpacity.set(
      withDelay(
        drawMs,
        withTiming(1, { duration: revealMs, easing: Easing.out(Easing.cubic) }, (finished) => {
          // One gentle pulse once the last-point halo first appears — never a
          // looping animation (see motion.ts's "no infinite loop past a
          // single deliberate moment" rule for charts).
          if (finished) {
            haloScale.set(withSequence(withTiming(1.5, { duration: 260 }), withTiming(1, { duration: 260 })));
          }
        })
      )
    );
  }, [polylinePoints, length, reduceMotion, drawProgress, revealOpacity, haloScale]);

  const lineAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - drawProgress.get()),
  }));
  const revealAnimatedProps = useAnimatedProps(() => ({
    opacity: revealOpacity.get(),
  }));
  const haloAnimatedProps = useAnimatedProps(() => ({
    r: LAST_POINT_HALO_RADIUS * haloScale.get(),
    opacity: revealOpacity.get(),
  }));

  if (entries.length === 0) {
    return <DashedNote label={emptyLabel ?? t('progress.noWeightEntries')} />;
  }

  if (entries.length === 1) {
    return <DashedNote label={needMoreLabel ?? t('progress.needMoreEntries')} />;
  }

  const maxValue = Math.max(...values);
  const lastPoint = points[points.length - 1];
  const fillPoints = `${polylinePoints} ${lastPoint.x},${VIEW_HEIGHT} ${points[0].x},${VIEW_HEIGHT}`;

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
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} onLayout={handleLayout}>
        <Svg width={chartWidth} height={VIEW_HEIGHT} viewBox={`0 0 ${chartWidth} ${VIEW_HEIGHT}`}>
          <Defs>
            <LinearGradient id="weightChartFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.25} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {gridYs.map((y) => (
            <Line key={y} x1={PAD_X} y1={y} x2={chartWidth - PAD_X} y2={y} stroke={theme.border} strokeWidth={1} />
          ))}
          <Polygon points={fillPoints} fill="url(#weightChartFill)" />
          {goalY !== null ? (
            <AnimatedLine
              x1={PAD_X}
              y1={goalY}
              x2={chartWidth - PAD_X}
              y2={goalY}
              stroke={theme.chartTarget}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              animatedProps={revealAnimatedProps}
            />
          ) : null}
          <AnimatedPolyline
            points={polylinePoints}
            fill="none"
            stroke={theme.primary}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${length} ${length}`}
            animatedProps={lineAnimatedProps}
          />
          <AnimatedCircle cx={lastPoint.x} cy={lastPoint.y} fill={theme.primary} fillOpacity={0.18} animatedProps={haloAnimatedProps} />
          <AnimatedCircle cx={lastPoint.x} cy={lastPoint.y} r={LAST_POINT_RADIUS} fill={theme.primary} animatedProps={revealAnimatedProps} />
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

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Line, Svg } from 'react-native-svg';

import { AnimatedBar } from '@/components/progress/animated-bar';
import { GhostBars } from '@/components/progress/ghost-bars';
import { ThemedText } from '@/components/themed-text';
import { Duration, resolveDuration, staggerDelay } from '@/constants/motion';
import { useTheme } from '@/hooks/use-theme';
import { computeWeightBars, groupChartPoints, MIN_CHART_WIDTH, pickEvenlySpaced, resolveChartWidth } from '@/lib/chart-geometry';
import { formatChartLabel } from '@/lib/chart-label';
import { formatDecimal } from '@/lib/format-number';

const AnimatedLine = Animated.createAnimatedComponent(Line);

type WeightChartEntry = {
  date: string;
  /** Already converted to the display unit (kg or lb) — this component
   * never converts units itself. */
  value: number;
};

type WeightBarsChartProps = {
  entries: WeightChartEntry[];
  goal?: number | null;
  unit: string;
  language: string;
  accessibilityLabel: string;
  /** Ready-made "Last 90 days" string (the screen already has the period
   * label from `PERIOD_OPTIONS`) — shown top-left, above the chart. */
  periodLabel: string;
  /** Overrides the default (weight-specific) empty-state copy — e.g. the
   * body-measurements tab, which plots the same chart shape for a
   * different metric. */
  emptyLabel?: string;
  needMoreLabel?: string;
};

const VIEW_HEIGHT = 190;
const PAD_X = 4;
const PAD_Y = 8;
// Beyond this many bars they'd get thinner than ~8px and start merging —
// group-compress down to this count instead (see `groupChartPoints`).
const MAX_BARS = 14;
const MAX_DATE_LABELS = 4;
// The dimmest bar still needs to read clearly against a light background —
// plain `primary` at the originally-considered 0.35 was too faint there, so
// the floor is raised a touch.
const MIN_BAR_OPACITY = 0.4;

export function WeightBarsChart({
  entries,
  goal = null,
  unit,
  language,
  accessibilityLabel,
  periodLabel,
  emptyLabel,
  needMoreLabel,
}: WeightBarsChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const revealOpacity = useSharedValue(0);
  const [chartWidth, setChartWidth] = useState(MIN_CHART_WIDTH);

  function handleLayout(event: LayoutChangeEvent) {
    setChartWidth(resolveChartWidth(event.nativeEvent.layout.width));
  }

  const hasChart = entries.length >= 2;
  const points = hasChart ? entries.map((entry) => ({ key: entry.date, value: entry.value })) : [];
  const groupedPoints = groupChartPoints(points, MAX_BARS);
  const values = groupedPoints.map((point) => point.value);
  const valuesKey = values.join(',');

  useEffect(() => {
    const drawMs = resolveDuration(Duration.chart, reduceMotion);
    const revealMs = resolveDuration(Duration.fast, reduceMotion);
    if (drawMs <= 0) {
      revealOpacity.set(1);
      return;
    }
    const lastBarDelay = staggerDelay(values.length - 1, reduceMotion);
    revealOpacity.set(0);
    revealOpacity.set(withDelay(lastBarDelay + drawMs, withTiming(1, { duration: revealMs, easing: Easing.out(Easing.cubic) })));
  }, [valuesKey, values.length, goal, reduceMotion, revealOpacity]);

  const revealAnimatedProps = useAnimatedProps(() => ({
    opacity: revealOpacity.get(),
  }));

  if (entries.length === 0) {
    return <GhostBars label={emptyLabel ?? t('progress.noWeightEntries')} />;
  }

  if (entries.length === 1) {
    return <GhostBars label={needMoreLabel ?? t('progress.needMoreEntries')} />;
  }

  const { bars, goalY } = computeWeightBars(values, goal, { width: chartWidth, height: VIEW_HEIGHT, padX: PAD_X, padY: PAD_Y });
  const dateLabelPoints = pickEvenlySpaced(groupedPoints, MAX_DATE_LABELS);

  return (
    <View>
      <View style={styles.labelRow}>
        <ThemedText type="caption" themeColor="textSecondary">
          {periodLabel}
        </ThemedText>
        {goal !== null ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {t('progress.goalLegend', { value: formatDecimal(goal, language), unit })}
          </ThemedText>
        ) : null}
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} onLayout={handleLayout}>
        <Svg width={chartWidth} height={VIEW_HEIGHT} viewBox={`0 0 ${chartWidth} ${VIEW_HEIGHT}`}>
          {bars.map((bar, index) => (
            <AnimatedBar
              key={groupedPoints[index]!.key}
              bar={bar}
              fill={theme.primary}
              // A soft rise in opacity left-to-right, same idea as
              // CaloriesBarChart's gradient — the last (most recent) bar is
              // always full strength and visually the brightest.
              fillOpacity={index === bars.length - 1 ? 1 : MIN_BAR_OPACITY + (1 - MIN_BAR_OPACITY) * (bars.length > 1 ? index / (bars.length - 1) : 1)}
              delayMs={staggerDelay(index, reduceMotion)}
              reduceMotion={reduceMotion}
            />
          ))}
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
        </Svg>
      </View>
      <View style={styles.dateLabelRow}>
        {dateLabelPoints.map((point) => (
          <ThemedText key={point.key} type="caption" themeColor="textSecondary" style={styles.dateLabel} numberOfLines={1}>
            {formatChartLabel(point.key)}
          </ThemedText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateLabel: {
    flexShrink: 1,
  },
});

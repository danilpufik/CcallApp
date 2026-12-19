import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Line, Rect, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { DashedNote } from '@/components/ui';
import { Duration, resolveDuration, staggerDelay } from '@/constants/motion';
import { interFont } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { computeBarChart, MIN_CHART_WIDTH, resolveChartWidth, weekdayShort, type BarChartBar } from '@/lib/chart-geometry';
import { formatChartLabel } from '@/lib/chart-label';
import { formatNumber } from '@/lib/format-number';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedLine = Animated.createAnimatedComponent(Line);

type AnimatedBarProps = {
  bar: BarChartBar;
  fill: string;
  fillOpacity: number;
  delayMs: number;
  reduceMotion: boolean;
};

/** Grows a single bar from its baseline (height 0) up to its full height,
 * starting `delayMs` after mount/dataset-change — staggered per bar so a
 * row of bars fills in left-to-right rather than popping in at once. */
function AnimatedBar({ bar, fill, fillOpacity, delayMs, reduceMotion }: AnimatedBarProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    const ms = resolveDuration(Duration.chart, reduceMotion);
    if (ms <= 0) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(withDelay(delayMs, withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) })));
  }, [bar.height, bar.y, delayMs, reduceMotion, progress]);

  const animatedProps = useAnimatedProps(() => {
    const height = bar.height * progress.get();
    return { height, y: bar.y + bar.height - height };
  });

  return (
    <AnimatedRect x={bar.x} width={bar.width} fill={fill} fillOpacity={fillOpacity} rx={Math.min(9, bar.width / 2)} animatedProps={animatedProps} />
  );
}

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

const VIEW_HEIGHT = 150;
const PAD_X = 10;
const PAD_Y = 10;
const WEEKDAY_LABEL_MAX_POINTS = 7;

export function CaloriesBarChart({ points, target, language, accessibilityLabel }: CaloriesBarChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const revealOpacity = useSharedValue(0);
  const [chartWidth, setChartWidth] = useState(MIN_CHART_WIDTH);

  function handleLayout(event: LayoutChangeEvent) {
    setChartWidth(resolveChartWidth(event.nativeEvent.layout.width));
  }

  const values = points.map((point) => point.value);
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
  }, [valuesKey, values.length, target, reduceMotion, revealOpacity]);

  const revealAnimatedProps = useAnimatedProps(() => ({
    opacity: revealOpacity.get(),
  }));

  if (points.length === 0) {
    return <DashedNote label={t('progress.noDataInPeriod')} />;
  }

  const { bars, targetY } = computeBarChart(values, target, { width: chartWidth, height: VIEW_HEIGHT, padX: PAD_X, padY: PAD_Y });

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
      <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} onLayout={handleLayout}>
        <Svg width={chartWidth} height={VIEW_HEIGHT} viewBox={`0 0 ${chartWidth} ${VIEW_HEIGHT}`}>
          {bars.map((bar, index) => (
            <AnimatedBar
              key={points[index].key}
              bar={bar}
              fill={bar.isOver ? theme.danger : theme.primary}
              // A soft rise in opacity left-to-right (never color, which
              // stays reserved for over/under target) — the same gentle
              // "latest day stands out a touch more" read as the weight
              // chart's gradient fill, applied to bars instead.
              fillOpacity={bar.isOver ? 1 : 0.55 + 0.45 * (bars.length > 1 ? index / (bars.length - 1) : 1)}
              delayMs={staggerDelay(index, reduceMotion)}
              reduceMotion={reduceMotion}
            />
          ))}
          {targetY !== null ? (
            <AnimatedLine
              x1={PAD_X}
              y1={targetY}
              x2={chartWidth - PAD_X}
              y2={targetY}
              stroke={theme.chartTarget}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              animatedProps={revealAnimatedProps}
            />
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
    ...interFont(600),
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
  },
});

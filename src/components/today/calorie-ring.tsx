import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Circle, Svg } from 'react-native-svg';

import { AnimatedNumber } from '@/components/ui';
import { ThemedText } from '@/components/themed-text';
import { Duration, resolveDuration } from '@/constants/motion';
import { getCalorieSummary } from '@/features/food-log/calorie-summary';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format-number';
import { computeRing, ringProgress } from '@/lib/ring-geometry';
import { safeNumber } from '@/lib/safe-number';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_MAX_SIZE = 180;
const RING_MIN_SIZE = 120;
const STROKE_WIDTH = 14;

type CalorieRingProps = {
  consumed: number;
  /** Already burn-adjusted — the same value passed to `getCalorieSummary`
   * for the text next to this ring, never recomputed here. */
  target: number;
};

export function CalorieRing({ consumed, target }: CalorieRingProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [measuredWidth, setMeasuredWidth] = useState(RING_MAX_SIZE);
  const progress = ringProgress(consumed, target);
  const animatedProgress = useSharedValue(progress);

  useEffect(() => {
    const ms = resolveDuration(Duration.chart, reduceMotion);
    if (ms <= 0) {
      animatedProgress.set(progress);
      return;
    }
    animatedProgress.set(withTiming(progress, { duration: ms, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduceMotion, animatedProgress]);

  function handleLayout(event: LayoutChangeEvent) {
    setMeasuredWidth(event.nativeEvent.layout.width);
  }

  const size = Math.max(RING_MIN_SIZE, Math.min(RING_MAX_SIZE, measuredWidth));
  const geometry = computeRing(progress, size, STROKE_WIDTH);
  const summary = getCalorieSummary(consumed, target);
  const isOver = summary.state === 'over';
  const strokeColor = isOver ? theme.danger : theme.primary;

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: safeNumber(computeRing(animatedProgress.get(), size, STROKE_WIDTH).dashOffset),
  }));

  const accessibilityLabel = t('today.ringAccessibilityLabel', {
    consumed: formatNumber(Math.round(consumed), i18n.language),
    target: formatNumber(Math.round(target), i18n.language),
    unit: t('common.kcal'),
  });

  return (
    <View style={styles.wrapper} onLayout={handleLayout}>
      <View
        style={{ width: size, height: size }}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 0, max: Math.round(target), now: Math.round(Math.min(consumed, target)) }}>
        {/* Rotating the whole <Svg> (not the Circle's rotation/originX/originY
            props) starts the arc at 12 o'clock without react-native-svg web
            emitting an invalid `transform-origin` DOM attribute. */}
        <Svg width={size} height={size} style={styles.rotated}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={geometry.radius}
            stroke={theme.chartTarget}
            strokeOpacity={0.35}
            strokeWidth={STROKE_WIDTH}
            fill="none"
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={geometry.radius}
            stroke={strokeColor}
            strokeWidth={STROKE_WIDTH}
            strokeDasharray={`${geometry.circumference} ${geometry.circumference}`}
            strokeLinecap="round"
            fill="none"
            animatedProps={animatedProps}
          />
        </Svg>
        <View style={styles.centerContent} pointerEvents="none">
          {summary.state !== 'none' ? (
            <>
              <AnimatedNumber
                type="title"
                numeric
                value={summary.value}
                format={(n) => formatNumber(Math.round(n), i18n.language)}
                maxFontSizeMultiplier={1.3}
              />
              <ThemedText type="caption" themeColor={isOver ? 'danger' : 'textSecondary'} maxFontSizeMultiplier={1.3}>
                {isOver ? t('today.overTargetShort') : t('progress.remaining')}
              </ThemedText>
            </>
          ) : (
            <AnimatedNumber
              type="title"
              numeric
              value={consumed}
              format={(n) => formatNumber(Math.round(n), i18n.language)}
              maxFontSizeMultiplier={1.3}
            />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  rotated: {
    transform: [{ rotate: '-90deg' }],
  },
  centerContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

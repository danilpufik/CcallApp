import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Circle, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Duration, resolveDuration } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { computeRing, ringProgress } from '@/lib/ring-geometry';
import { safeNumber } from '@/lib/safe-number';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 48;
const STROKE_WIDTH = 5;

type MacroRingVariant = 'protein' | 'carbs' | 'fat';

type MacroRingProps = {
  variant: MacroRingVariant;
  label: string;
  consumed: number;
  target: number;
  /** Already-formatted "62 / 148 г" text under the label. */
  valueText: string;
};

/** Small per-macro ring + label + value — "Сьогодні"'s Б/В/Ж row. */
export function MacroRing({ variant, label, consumed, target, valueText }: MacroRingProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = ringProgress(consumed, target);
  const animatedProgress = useSharedValue(0);
  const geometry = computeRing(1, SIZE, STROKE_WIDTH);

  useEffect(() => {
    const ms = resolveDuration(Duration.chart, reduceMotion);
    if (ms <= 0) {
      animatedProgress.set(progress);
      return;
    }
    animatedProgress.set(withTiming(progress, { duration: ms, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduceMotion, animatedProgress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: safeNumber(computeRing(animatedProgress.get(), SIZE, STROKE_WIDTH).dashOffset),
  }));

  return (
    <View style={styles.col}>
      <View style={styles.labelRow}>
        <View style={[styles.dot, { backgroundColor: theme[variant] }]} />
        <ThemedText type="caption" style={styles.label}>
          {label}
        </ThemedText>
      </View>
      <View style={styles.ringRow}>
        <View style={{ width: SIZE, height: SIZE }}>
          <Svg width={SIZE} height={SIZE} style={styles.rotated}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={geometry.radius} stroke={theme.border} strokeWidth={STROKE_WIDTH} fill="none" />
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={geometry.radius}
              stroke={theme[variant]}
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={`${geometry.circumference} ${geometry.circumference}`}
              strokeLinecap="round"
              fill="none"
              animatedProps={animatedProps}
            />
          </Svg>
        </View>
        <ThemedText type="small" themeColor="textSecondary" numeric maxFontSizeMultiplier={1.4} style={styles.value}>
          {valueText}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  col: {
    flex: 1,
    gap: Spacing.one,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    flexShrink: 1,
  },
  ringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    flexWrap: 'wrap',
  },
  rotated: {
    transform: [{ rotate: '-90deg' }],
  },
  value: {
    flexShrink: 1,
  },
});

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Path, Svg } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { AnimatedNumber, PressableScale } from '@/components/ui';
import { Duration, resolveDuration } from '@/constants/motion';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { getCalorieSummary } from '@/features/food-log/calorie-summary';
import { computeMealArcs } from '@/features/food-log/meal-arcs';
import { resolveMealAppearance } from '@/features/food-log/meal-appearance';
import { getMealTypeOptions } from '@/features/food-log/meal-types';
import type { MealType } from '@/features/food-log/use-today-food-logs';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/lib/format-number';
import { haptic } from '@/lib/haptics';
import { safeNumber } from '@/lib/safe-number';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const STROKE_WIDTH = 18;
// Visual breathing room between adjacent meal arcs, in px along the arc
// centerline. Round caps stick out `STROKE_WIDTH / 2` past each arc's end, so
// the end points must sit `STROKE_WIDTH + CAP_GAP_PX` apart or two caps
// overlap into a darker blob (translucent tracks double up there). Converted
// to radians per render from the measured radius.
const CAP_GAP_PX = 5;
const MIN_WIDTH = 220;
const MAX_WIDTH = 320;
// Row under the arc's two ends for the "0" / target labels — below the round
// caps, never on top of them.
const END_LABEL_ROW = 22;
const ARC_AREA_HEIGHT = 196;
const PILL_HEIGHT = 38;
const PILL_HIT_SLOP = Math.ceil((Layout.minTouch - PILL_HEIGHT) / 2);

function arcPoint(t: number, cx: number, cy: number, r: number) {
  return { x: safeNumber(cx - r * Math.cos(t)), y: safeNumber(cy - r * Math.sin(t)) };
}

/** `t` runs 0 (left end, 9 o'clock) → π (right end, 3 o'clock), sweeping
 * clockwise over the top — matches `computeMealArcs`' angle convention
 * exactly, so callers never need their own trig. */
function buildArcPath(t0: number, t1: number, cx: number, cy: number, r: number): string {
  const p0 = arcPoint(t0, cx, cy, r);
  const p1 = arcPoint(t1, cx, cy, r);
  return `M ${p0.x} ${p0.y} A ${safeNumber(r)} ${safeNumber(r)} 0 0 1 ${p1.x} ${p1.y}`;
}

type MealArcFillProps = {
  d: string;
  length: number;
  stroke: string;
  progress: SharedValue<number>;
};

/** The animated portion of one meal's arc: `d`/`strokeDasharray` are
 * computed once per data change in plain JS (never per animation frame —
 * react-native-svg redraws a changed `d` on the CPU, which is exactly the
 * per-frame cost this screen avoids); only `strokeDashoffset` — a single
 * number — is driven by the shared `progress` value inside the worklet. */
function MealArcFill({ d, length, stroke, progress }: MealArcFillProps) {
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: safeNumber(length * (1 - progress.get())),
  }));
  return (
    <AnimatedPath
      d={d}
      stroke={stroke}
      strokeWidth={STROKE_WIDTH}
      strokeLinecap="round"
      fill="none"
      strokeDasharray={`${length} ${length}`}
      animatedProps={animatedProps}
    />
  );
}

type CalorieGaugeProps = {
  consumed: number;
  /** Already burn-adjusted — same value `getCalorieSummary` uses. */
  target: number;
  caloriesByMeal: Record<MealType, number>;
  hasEntries: boolean;
  onAddFood: () => void;
};

/** The half-circle calorie gauge replacing the old full-ring `CalorieRing`:
 * 4 per-meal arcs (breakfast → lunch → dinner → snack, left to right) so an
 * empty day still reads as "4 planned meals", not a bare gray track. */
export function CalorieGauge({ consumed, target, caloriesByMeal, hasEntries, onAddFood }: CalorieGaugeProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [measuredWidth, setMeasuredWidth] = useState(MAX_WIDTH);
  const progress = useSharedValue(0);
  const mealTypeOptions = useMemo(() => getMealTypeOptions(t), [t]);

  const width = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, measuredWidth));
  const cx = width / 2;
  const r = Math.max(1, (width - STROKE_WIDTH) / 2);
  const cy = r + STROKE_WIDTH / 2;
  const svgHeight = cy + STROKE_WIDTH / 2;

  const gapRad = (STROKE_WIDTH + CAP_GAP_PX) / r;
  const arcs = computeMealArcs({ caloriesByMeal, target, gapRad });
  const fillKey = arcs.map((arc) => arc.fillFraction).join(',');

  useEffect(() => {
    const ms = resolveDuration(Duration.chart, reduceMotion);
    if (ms <= 0) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) }));
  }, [fillKey, reduceMotion, progress]);

  function handleLayout(event: LayoutChangeEvent) {
    setMeasuredWidth(event.nativeEvent.layout.width);
  }

  const summary = getCalorieSummary(consumed, target);
  const isOver = summary.state === 'over';

  const accessibilityLabel = t('today.ringAccessibilityLabel', {
    consumed: formatNumber(Math.round(consumed), i18n.language),
    target: formatNumber(Math.round(target), i18n.language),
    unit: t('common.kcal'),
  });

  return (
    <View style={styles.wrapper} onLayout={handleLayout}>
      <View style={[styles.arcArea, { height: ARC_AREA_HEIGHT }]}>
        <View
          style={{ width, height: svgHeight + END_LABEL_ROW }}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={accessibilityLabel}
          accessibilityValue={{ min: 0, max: Math.round(target), now: Math.round(Math.min(consumed, target)) }}>
          <Svg width={width} height={svgHeight}>
            {arcs.map((arc) => {
              const appearance = resolveMealAppearance(arc.meal);
              const accent = theme[appearance.accentToken];
              const trackD = buildArcPath(arc.trackStart, arc.trackEnd, cx, cy, r);
              const fillLength = safeNumber(r * (arc.fillEnd - arc.trackStart));
              return (
                <Fragment key={arc.meal}>
                  <Path d={trackD} stroke={`${accent}42`} strokeWidth={STROKE_WIDTH} strokeLinecap="round" fill="none" />
                  {fillLength > 0 ? (
                    <MealArcFill d={buildArcPath(arc.trackStart, arc.fillEnd, cx, cy, r)} length={fillLength} stroke={accent} progress={progress} />
                  ) : null}
                </Fragment>
              );
            })}
          </Svg>
          <View style={styles.centerContent} pointerEvents="none">
            <AnimatedNumber
              value={summary.value}
              format={(n) => formatNumber(Math.round(n), i18n.language)}
              themeColor={isOver ? 'danger' : undefined}
              style={styles.centerNumber}
              maxFontSizeMultiplier={1.3}
            />
            <ThemedText type="caption" themeColor={isOver ? 'danger' : 'textSecondary'} maxFontSizeMultiplier={1.3}>
              {isOver ? t('today.overTargetShort') : t('progress.remaining')}
            </ThemedText>
          </View>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.endLabelLeft}>
            0
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numeric style={styles.endLabelRight}>
            {formatNumber(Math.round(target), i18n.language)}
          </ThemedText>
        </View>
      </View>

      {!hasEntries ? (
        <PressableScale
          onPress={() => {
            haptic.selection();
            onAddFood();
          }}
          hitSlop={PILL_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={t('today.ringEmptyHint')}
          style={({ pressed }) => [styles.pill, { backgroundColor: theme.primarySoft, borderColor: `${theme.primary}66` }, pressed && styles.pressed]}>
          <ThemedText type="smallBold" themeColor="onPrimarySoft">
            {t('today.ringEmptyHint')}
          </ThemedText>
        </PressableScale>
      ) : null}

      <View style={styles.legend}>
        {arcs.map((arc) => {
          const appearance = resolveMealAppearance(arc.meal);
          const label = mealTypeOptions.find((option) => option.value === arc.meal)?.label ?? arc.meal;
          return (
            <View key={arc.meal} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: theme[appearance.accentToken] }]} />
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2} style={styles.legendLabel}>
                {label}
              </ThemedText>
              {hasEntries ? (
                <ThemedText type="caption" themeColor="textSecondary" numeric>
                  <ThemedText type="caption" numeric style={styles.legendValueBold}>
                    {formatNumber(Math.round(arc.eatenKcal), i18n.language)}
                  </ThemedText>
                  {` / ${formatNumber(arc.plannedKcal, i18n.language)}`}
                </ThemedText>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: Spacing.three,
    alignSelf: 'stretch',
  },
  arcArea: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  centerContent: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: END_LABEL_ROW + Spacing.four,
    alignItems: 'center',
  },
  centerNumber: {
    fontSize: 48,
    // The `ThemedText` default line height is smaller than 48px, and iOS
    // clips the top of glyphs taller than their line box — set one that fits.
    lineHeight: 56,
    letterSpacing: -0.5,
    ...interFont(600),
  },
  endLabelLeft: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
  endLabelRight: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  pill: {
    height: PILL_HEIGHT,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Layout.cardPadding,
  },
  pressed: {
    opacity: 0.7,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: 14,
    columnGap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    maxWidth: '100%',
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  legendLabel: {
    flexShrink: 1,
  },
  legendValueBold: {
    ...interFont(600),
  },
});

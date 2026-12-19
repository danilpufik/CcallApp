import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { AnimatedNumber } from '@/components/ui';
import { Spring } from '@/constants/motion';
import { Layout, Spacing, interFont } from '@/constants/theme';
import { FLAME_MAX_SIZE, flameScaleForStreak } from '@/features/streak/flame-size';
import { useStreak } from '@/features/streak/use-streak';
import { useBreathingScale } from '@/hooks/use-breathing-scale';
import { useTheme } from '@/hooks/use-theme';

const BREATH_SCALE = 1.06;
const BREATH_HALF_MS = 1200;

/** Sits next to the date title on "Сьогодні". Tapping it opens the
 * achievements screen. The flame's own icon/number colour already carries
 * the three states (full colour / muted / outline-only), so no extra
 * text label is needed in the visual layout — only in `accessibilityLabel`. */
export function StreakBadge() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const streak = useStreak();
  const { state, current } = streak;
  const reduceMotion = useReducedMotion();

  const growthScale = useSharedValue(flameScaleForStreak(current));
  const breathScale = useBreathingScale(state === 'active-logged', BREATH_SCALE, BREATH_HALF_MS);
  const previousCurrentRef = useRef(current);

  // Grows smoothly via `transform: scale` against a fixed-size icon — a
  // `Spring.pop` on the way up reads as the flame "popping" when the streak
  // grows, never a discrete jump. First render sets the value directly
  // (no pop-in from nothing).
  useEffect(() => {
    const target = flameScaleForStreak(current);
    if (current === previousCurrentRef.current) {
      growthScale.set(target);
    } else if (reduceMotion) {
      growthScale.set(target);
    } else {
      growthScale.set(withSpring(target, Spring.pop));
    }
    previousCurrentRef.current = current;
  }, [current, growthScale, reduceMotion]);

  const flameAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: growthScale.get() * breathScale.get() }],
  }));

  if (streak.isLoading || streak.isPausedWithoutData) {
    return null;
  }

  // `theme.border` fails the ≥3:1 graphic-contrast bar against the screen
  // background in both themes (checked: ~1.2:1) — `textSecondary` passes
  // comfortably (≥6:1) and is used for both non-"logged" states; the number
  // itself (present only when a streak is alive) is what visually tells
  // "pending" apart from "none".
  const color = state === 'active-logged' ? theme.primary : theme.textSecondary;

  const accessibilityLabel =
    state === 'active-logged'
      ? t('streak.badgeLoggedA11y', { count: current })
      : state === 'active-pending'
        ? t('streak.badgePendingA11y', { count: current })
        : t('streak.badgeNoneA11y');

  return (
    <Pressable
      onPress={() => router.push('/achievements')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.badge, pressed && styles.pressed]}>
      {/* Fixed-size slot: the flame itself grows from day 1 to day 7, but the
          badge (and the title row next to it) never shifts around. */}
      <View style={styles.flameSlot}>
        <Animated.View style={flameAnimatedStyle}>
          <SymbolView
            name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
            size={FLAME_MAX_SIZE}
            tintColor={color}
          />
        </Animated.View>
      </View>
      {state !== 'none' ? (
        <AnimatedNumber value={current} format={(n) => String(Math.round(n))} style={[styles.count, { color }]} maxFontSizeMultiplier={1.3} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
    minWidth: Layout.minTouch,
    minHeight: Layout.minTouch,
    paddingHorizontal: Spacing.one,
  },
  flameSlot: {
    width: FLAME_MAX_SIZE,
    height: FLAME_MAX_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    ...interFont(600),
  },
  pressed: {
    opacity: 0.7,
  },
});

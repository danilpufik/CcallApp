import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AnimatedNumber } from '@/components/ui';
import { Layout, Spacing, interFont } from '@/constants/theme';
import { FLAME_MAX_SIZE, flameSizeForStreak } from '@/features/streak/flame-size';
import { useStreak } from '@/features/streak/use-streak';
import { useTheme } from '@/hooks/use-theme';

/** Sits next to the date title on "Сьогодні". Tapping it opens the
 * achievements screen. The flame's own icon/number colour already carries
 * the three states (full colour / muted / outline-only), so no extra
 * text label is needed in the visual layout — only in `accessibilityLabel`. */
export function StreakBadge() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const streak = useStreak();

  if (streak.isLoading || streak.isPausedWithoutData) {
    return null;
  }

  const { state, current } = streak;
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
        <SymbolView
          name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
          size={state === 'none' ? flameSizeForStreak(0) : flameSizeForStreak(current)}
          tintColor={color}
        />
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

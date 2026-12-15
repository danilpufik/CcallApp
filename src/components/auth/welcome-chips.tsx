import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDecimal, formatNumber, formatSignedDecimal } from '@/lib/format-number';

// Free-area heights (pt) below which chips are dropped — the language pill
// sits in the top ~52pt of the same area.
const MIN_AREA_FOR_ANY_CHIP = 150;
const MIN_AREA_FOR_ALL_CHIPS = 240;
const FLOAT_RANGE_PX = 4;
const FLOAT_LEG_MS = 5000;
const STAGGER_MS = 700;

type ChipSpec = {
  key: string;
  rotateDeg: number;
  top: `${number}%`;
  left?: `${number}%`;
  right?: `${number}%`;
  /** Centers the chip horizontally (a full-width wrapper + alignItems —
   * RN has no percentage translateX to do it with a transform). */
  centered?: boolean;
};

const CHIPS: ChipSpec[] = [
  { key: 'protein', rotateDeg: -6, top: '12%', left: '4%' },
  { key: 'water', rotateDeg: 5, top: '30%', right: '4%' },
  { key: 'pace', rotateDeg: -3, top: '52%', centered: true },
];

function useFloatStyle(index: number, rotateDeg: number) {
  const offset = useSharedValue(-FLOAT_RANGE_PX);

  useEffect(() => {
    // Starts each chip at a different point in the cycle (stagger) so the
    // three never move in lockstep — purely cosmetic variety. Runs once on
    // mount only — `index` never changes for a given chip.
    offset.set(
      withDelay(
        index * STAGGER_MS,
        withRepeat(withTiming(FLOAT_RANGE_PX, { duration: FLOAT_LEG_MS }), -1, true, undefined, ReduceMotion.System)
      )
    );
  }, [offset, index]);

  // The rotation has to live in THIS transform: an animated style's
  // `transform` replaces (not merges with) a static one, which silently
  // dropped the tilt before.
  return useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotateDeg}deg` }, { translateY: offset.get() }],
  }));
}

function FloatingChip({ spec, label, index }: { spec: ChipSpec; label: string; index: number }) {
  const theme = useTheme();
  const floatStyle = useFloatStyle(index, spec.rotateDeg);

  const chip = (
    <Animated.View
      style={[
        styles.chip,
        spec.centered ? styles.chipInFlow : { top: spec.top, left: spec.left, right: spec.right },
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.border,
          shadowColor: theme.scrim,
        },
        floatStyle,
      ]}>
      <ThemedText type="small" themeColor="text">
        {label}
      </ThemedText>
    </Animated.View>
  );

  if (!spec.centered) {
    return chip;
  }
  return <View style={[styles.centerRow, { top: spec.top }]}>{chip}</View>;
}

/** Three decorative, non-interactive "proof" chips floating over the
 * welcome screen's glow — hidden from assistive tech entirely (there's
 * nothing here a screen reader user needs, the real content is the
 * headline/buttons below). `compact` (short screens, ~568-600pt tall) drops
 * the third chip so it can never collide with the bottom button block. */
export function WelcomeChips({ areaHeight }: { areaHeight: number }) {
  const { t, i18n } = useTranslation();

  const labels: Record<string, string> = {
    protein: `${t('settings.protein')} · ${formatNumber(148, i18n.language)} ${t('common.grams')}`,
    water: `${t('water.title')} · ${formatDecimal(2.9, i18n.language, 1)} ${t('common.liters')}`,
    pace: `${formatSignedDecimal(-0.5, i18n.language, 1)} ${t('settings.kgPerWeek')}`,
  };

  // Positions are percentages of the free area ABOVE the bottom block (the
  // parent measures it), so chips can never run into the wordmark/features/
  // buttons whatever the screen height: the 3rd chip goes first when that
  // area is short, all of them when it is very short.
  const visibleChips = areaHeight < MIN_AREA_FOR_ANY_CHIP ? [] : areaHeight < MIN_AREA_FOR_ALL_CHIPS ? CHIPS.slice(0, 2) : CHIPS;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {visibleChips.map((spec, index) => (
        <FloatingChip key={spec.key} spec={spec} label={labels[spec.key]} index={index} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centerRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    // Nudges the centered chip a little to the left of true center (the
    // wrapper's right padding shifts its midpoint by half this amount).
    paddingRight: '14%',
  },
  chipInFlow: {
    position: 'relative',
  },
  chip: {
    position: 'absolute',
    height: 36,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});

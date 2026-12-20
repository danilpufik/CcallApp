import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Duration, resolveDuration, Spring } from '@/constants/motion';
import { Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

import { PressableScale } from './pressable-scale';

const RADIO_SIZE = 22;
const DOT_SIZE = 10;

function RadioIndicator({ selected }: { selected: boolean }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const dotScale = useSharedValue(selected ? 1 : 0);
  const borderProgress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    dotScale.set(reduceMotion ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, Spring.pop));
    borderProgress.set(withTiming(selected ? 1 : 0, { duration: resolveDuration(Duration.fast, reduceMotion) }));
  }, [selected, reduceMotion, dotScale, borderProgress]);

  const dotStyle = useAnimatedStyle(() => ({ transform: [{ scale: dotScale.get() }] }));
  const selectedBorderStyle = useAnimatedStyle(() => ({ opacity: borderProgress.get() }));

  return (
    <View style={[styles.radio, { borderColor: theme.border }]}>
      <Animated.View style={[styles.radio, styles.radioOverlay, { borderColor: theme.primary }, selectedBorderStyle]} />
      <Animated.View style={[styles.radioDot, { backgroundColor: theme.primary }, dotStyle]} />
    </View>
  );
}

type SelectRowProps = {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  divider?: boolean;
  accessibilityLabel?: string;
};

/** A flat, line-divided alternative to `OptionList`'s bordered cards — same
 * "no tiles" language as the rest of the redesign. Selection is a radio
 * circle that pops in with `Spring.pop`, not a card border/background. */
export function SelectRow({ title, subtitle, selected, onPress, divider = false, accessibilityLabel }: SelectRowProps) {
  const theme = useTheme();

  return (
    <PressableScale
      onPress={() => {
        haptic.selection();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [styles.row, divider && { borderBottomWidth: 1, borderBottomColor: theme.border }, pressed && styles.pressed]}>
      <View style={styles.titles}>
        <ThemedText type="default">{title}</ThemedText>
        {subtitle ? (
          <ThemedText type="caption" themeColor="textSecondary">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      <RadioIndicator selected={selected} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: Layout.minTouch + Spacing.one,
    paddingVertical: Spacing.two,
  },
  titles: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
  radio: {
    width: RADIO_SIZE,
    height: RADIO_SIZE,
    borderRadius: RADIO_SIZE / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOverlay: {
    position: 'absolute',
  },
  radioDot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
  },
});

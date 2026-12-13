import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Duration } from '@/constants/motion';
import { Layout, Radius } from '@/constants/theme';
import { useMotion } from '@/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

const SEGMENT_HEIGHT = 38;
// Pads the real touch target up to Layout.minTouch without growing the
// segment's own visual height — same idiom as Button's sm size/Chip.
const SEGMENT_HIT_SLOP = Math.ceil((Layout.minTouch - SEGMENT_HEIGHT) / 2);

type SegmentedControlProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const theme = useTheme();
  const { reduceMotion } = useMotion();
  const indicatorX = useSharedValue(0);
  const indicatorWidth = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);
  const layoutsRef = useRef<Map<T, { x: number; width: number }>>(new Map());
  const hasPositionedRef = useRef(false);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.get() }],
    width: indicatorWidth.get(),
    opacity: indicatorOpacity.get(),
  }));

  function positionIndicator(target: T, animate: boolean) {
    const layout = layoutsRef.current.get(target);
    if (!layout) {
      return;
    }
    hasPositionedRef.current = true;
    if (animate && !reduceMotion) {
      indicatorX.set(withTiming(layout.x, { duration: Duration.base, easing: Easing.inOut(Easing.cubic) }));
      indicatorWidth.set(withTiming(layout.width, { duration: Duration.base, easing: Easing.inOut(Easing.cubic) }));
    } else {
      indicatorX.set(layout.x);
      indicatorWidth.set(layout.width);
    }
    indicatorOpacity.set(1);
  }

  // Drives every value change. Animated only once the indicator has been
  // placed before; the FIRST placement is instant — it covers a control that
  // starts with `value === null` (no segment picked yet, e.g. onboarding "Sex")
  // and is then selected, where the indicator was never positioned and so
  // stayed invisible. When a value is already set at mount, no layout is
  // measured yet at this point (positionIndicator then no-ops) and the first
  // placement happens from handleSegmentLayout below instead.
  useEffect(() => {
    if (value !== null) {
      positionIndicator(value, hasPositionedRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Re-snaps the indicator on every (re)measure of the selected segment, so a
  // window resize / orientation change / font-scale change never leaves it at
  // a stale x/width.
  function handleSegmentLayout(optionValue: T, event: LayoutChangeEvent) {
    const { x, width } = event.nativeEvent.layout;
    layoutsRef.current.set(optionValue, { x, width });
    if (optionValue === value) {
      positionIndicator(optionValue, false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.muted }]}>
      <Animated.View
        style={[styles.indicator, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, indicatorStyle]}
      />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              haptic.selection();
              onChange(option.value);
            }}
            onLayout={(event) => handleSegmentLayout(option.value, event)}
            hitSlop={SEGMENT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.segment, pressed && styles.pressed]}>
            <View
              style={[
                styles.segmentInner,
                // No segment is selected yet (e.g. onboarding "Sex") — the
                // indicator stays invisible (see positionIndicator above), so
                // without this outline the control reads as disabled rather
                // than as an unmade choice.
                value === null && { borderWidth: 1, borderColor: theme.border, borderRadius: Radius.sm },
              ]}>
              <ThemedText type={selected ? 'smallBold' : 'small'} themeColor={selected ? 'text' : 'textSecondary'}>
                {option.label}
              </ThemedText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    padding: 3,
    gap: 2,
  },
  indicator: {
    position: 'absolute',
    top: 3,
    left: 0,
    height: SEGMENT_HEIGHT,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
  },
  segmentInner: {
    height: SEGMENT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

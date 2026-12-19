import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Spring } from '@/constants/motion';
import { Layout, Radius } from '@/constants/theme';
import { useMotion } from '@/hooks/use-motion';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

const PILL_HEIGHT = 36;
const PILL_HIT_SLOP = Math.ceil((Layout.minTouch - PILL_HEIGHT) / 2);

type PillTabsOption<T extends string> = { value: T; label: string };

type PillTabsProps<T extends string> = {
  options: PillTabsOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 'light' (default) — active pill is `text`-on-`background` (the
   * search/list tab style). 'soft' — active pill is `primarySoft` with a
   * `primary` border at ~40% (the period-picker style). */
  tone?: 'light' | 'soft';
};

/** A row of separate pills with one shared background indicator that
 * slides (translateX/width, measured via onLayout) to whichever pill is
 * selected — same measurement idiom as `SegmentedControl`, but for pills
 * that sit apart with visible gaps instead of one contiguous track. */
export function PillTabs<T extends string>({ options, value, onChange, tone = 'light' }: PillTabsProps<T>) {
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
      indicatorX.set(withSpring(layout.x, Spring.soft));
      indicatorWidth.set(withSpring(layout.width, Spring.soft));
    } else {
      indicatorX.set(layout.x);
      indicatorWidth.set(layout.width);
    }
    indicatorOpacity.set(withTiming(1, { duration: 1 }));
  }

  function handleLayout(optionValue: T, event: LayoutChangeEvent) {
    const { x, width } = event.nativeEvent.layout;
    layoutsRef.current.set(optionValue, { x, width });
    if (optionValue === value) {
      positionIndicator(optionValue, hasPositionedRef.current);
    }
  }

  const indicatorColor = tone === 'soft' ? theme.primarySoft : theme.text;
  const indicatorBorder = tone === 'soft' ? `${theme.primary}66` : 'transparent';

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Animated.View
        style={[
          styles.indicator,
          { backgroundColor: indicatorColor, borderWidth: tone === 'soft' ? 1 : 0, borderColor: indicatorBorder },
          indicatorStyle,
        ]}
      />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              if (!selected) {
                haptic.selection();
                positionIndicator(option.value, true);
                onChange(option.value);
              }
            }}
            onLayout={(event) => handleLayout(option.value, event)}
            hitSlop={PILL_HIT_SLOP}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.pill,
              !selected && { backgroundColor: theme.backgroundElement, borderWidth: 1, borderColor: theme.border },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="small" themeColor={selected ? (tone === 'soft' ? 'onPrimarySoft' : 'background') : 'textSecondary'}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: PILL_HEIGHT,
    borderRadius: Radius.pill,
  },
  pill: {
    height: PILL_HEIGHT,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
});

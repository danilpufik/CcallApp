import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Duration, resolveDuration, Spring } from '@/constants/motion';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

const TRACK_WIDTH = 51;
const TRACK_HEIGHT = 31;
const THUMB_SIZE = 27;
const THUMB_INSET = 2;
const THUMB_TRAVEL = TRACK_WIDTH - THUMB_SIZE - THUMB_INSET * 2;

type ToggleProps = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
};

/** Custom track + thumb (not RN's native `Switch`) so the thumb's slide can
 * use `Spring.press` — same props API as before, every call site unchanged. */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled }: ToggleProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();

  const thumbX = useSharedValue(value ? THUMB_TRAVEL : 0);
  const onTrackOpacity = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    thumbX.set(reduceMotion ? (value ? THUMB_TRAVEL : 0) : withSpring(value ? THUMB_TRAVEL : 0, Spring.press));
    onTrackOpacity.set(withTiming(value ? 1 : 0, { duration: resolveDuration(Duration.fast, reduceMotion) }));
  }, [value, reduceMotion, thumbX, onTrackOpacity]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.get() }],
  }));
  const onTrackStyle = useAnimatedStyle(() => ({
    opacity: onTrackOpacity.get(),
  }));

  return (
    <Pressable
      onPress={() => {
        haptic.selection();
        onValueChange(!value);
      }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={({ pressed }) => [styles.track, { backgroundColor: `${theme.textSecondary}66` }, disabled && styles.disabled, pressed && styles.pressed]}>
      <Animated.View style={[styles.track, styles.trackOverlay, { backgroundColor: theme.primary }, onTrackStyle]} />
      <Animated.View style={[styles.thumb, { backgroundColor: theme.onScrim }, thumbStyle]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    justifyContent: 'center',
  },
  trackOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    marginLeft: THUMB_INSET,
  },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
});

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { Duration } from '@/constants/motion';
import { useTheme } from '@/hooks/use-theme';

const PARTICLE_COUNT = 10;
const MAX_RADIUS = 28;
const FLASH_DURATION_MS = Duration.slow;

function Particle({ angle, progress, color }: { angle: number; progress: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    const distance = p * MAX_RADIUS;
    return {
      opacity: 1 - p,
      transform: [{ translateX: Math.cos(angle) * distance }, { translateY: Math.sin(angle) * distance }, { scale: 1 - p * 0.5 }],
    };
  });
  return <Animated.View style={[styles.particle, { backgroundColor: color }, style]} />;
}

/** A single light particle burst around a just-unlocked achievement's icon
 * — plays once (no loop, `Duration.slow`), at most `PARTICLE_COUNT`
 * particles, and is skipped entirely under reduce-motion. The unlocked
 * state itself is still fully conveyed by the filled circle + checkmark it
 * sits behind, so reduce-motion loses nothing but the flourish. */
export function UnlockFlash() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!reduceMotion) {
      progress.set(withTiming(1, { duration: FLASH_DURATION_MS, easing: Easing.out(Easing.cubic) }));
    }
  }, [reduceMotion, progress]);

  if (reduceMotion) {
    return null;
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: PARTICLE_COUNT }, (_, i) => (
        <Particle key={i} angle={(i / PARTICLE_COUNT) * Math.PI * 2} progress={progress} color={theme.primary} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 5,
    height: 5,
    marginTop: -2.5,
    marginLeft: -2.5,
    borderRadius: 2.5,
  },
});

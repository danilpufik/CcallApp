import type { PropsWithChildren } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { Duration } from '@/constants/motion';

/**
 * Soft whole-screen fade-in on first mount for a "sheet" (a quick,
 * single-purpose modal form) — the B4 counterpart to `EnterStagger`'s
 * cascade for full browse/list screens, which get a stagger instead. */
export function ScreenFadeIn({ children }: PropsWithChildren) {
  return (
    <Animated.View style={styles.flex} entering={FadeIn.duration(Duration.base).reduceMotion(ReduceMotion.System)}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});

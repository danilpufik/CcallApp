import { useState } from 'react';
import { Pressable, type PressableProps } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Duration, PRESS_SCALE, Spring } from '@/constants/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Drop-in replacement for RN's `Pressable` that also applies a light
 * `PRESS_SCALE` squeeze on press — the one "bounce"-adjacent exception this
 * app's otherwise bounce-free motion language allows. Every other prop
 * (`style`, `children`, `onPress`, `disabled`, `accessibility*`, `hitSlop`,
 * ...) behaves exactly like the plain `Pressable` it replaces — both
 * `style` and `children` may still be the `(state) => ...` render-prop
 * form RN's own `Pressable` supports.
 *
 * The scale is applied to the Pressable's OWN body (merged into its
 * `style`, via `Animated.createAnimatedComponent`) rather than to an inner
 * wrapper around `children` — otherwise only the content inside a
 * fixed-size button would shrink, not the button itself.
 *
 * Disabled elements never scale. Reduce-motion keeps only whatever
 * opacity/style feedback the caller's own `style` already provides.
 */
export function PressableScale({ onPressIn, onPressOut, disabled, children, style, ...rest }: PressableProps) {
  const scale = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  // `Animated.createAnimatedComponent` cannot resolve a `(state) => style`
  // function (it silently drops it — on web every Button/Chip/ListRow lost
  // its background, size and radius). So the render-prop `style` is resolved
  // HERE from our own `pressed` state and handed over as a plain array.
  const [pressed, setPressed] = useState(false);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(event) => {
        setPressed(true);
        if (!disabled && !reduceMotion) {
          scale.set(withTiming(PRESS_SCALE, { duration: Duration.fast, easing: Easing.out(Easing.cubic) }));
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        if (!disabled && !reduceMotion) {
          // The squeeze-in (above) stays a quick timing — the release is
          // where a small `Spring.press` overshoot reads as a "pop" back to
          // rest instead of a mechanical snap.
          scale.set(withSpring(1, Spring.press));
        }
        onPressOut?.(event);
      }}
      style={[typeof style === 'function' ? style({ pressed, hovered: false } as Parameters<typeof style>[0]) : style, animatedStyle]}
      {...rest}>
      {children}
    </AnimatedPressable>
  );
}

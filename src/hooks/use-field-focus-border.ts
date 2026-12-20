import { useEffect } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Duration, resolveDuration } from '@/constants/motion';
import { useTheme } from '@/hooks/use-theme';

/**
 * Shared focus-border behaviour for text fields (`AuthField`, `NumberField`):
 * a static base border (`danger` on error, else `border`) with a `primary`
 * overlay border that fades in/out on focus (`Duration.fast`). An error
 * always wins over the focus ring — no overlay while `hasError` is true.
 * `isFocused` is owned by the caller (shared with `useFieldErrorVisibility`,
 * which needs it too), not tracked internally here. */
export function useFieldFocusBorder(hasError: boolean, isFocused: boolean) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const focusProgress = useSharedValue(0);

  useEffect(() => {
    const target = isFocused && !hasError ? 1 : 0;
    focusProgress.set(reduceMotion ? target : withTiming(target, { duration: resolveDuration(Duration.fast, reduceMotion) }));
  }, [isFocused, hasError, reduceMotion, focusProgress]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: focusProgress.get() }));

  return {
    baseBorderColor: hasError ? theme.danger : theme.border,
    focusBorderColor: theme.primary,
    overlayStyle,
  };
}

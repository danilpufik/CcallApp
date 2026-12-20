import { useEffect, useState } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Duration, resolveDuration } from '@/constants/motion';
import { useTheme } from '@/hooks/use-theme';

/**
 * Shared focus-border behaviour for text fields (`AuthField`, `NumberField`):
 * a static base border (`danger` on error, else `border`) with a `primary`
 * overlay border that fades in/out on focus (`Duration.fast`). An error
 * always wins over the focus ring — no overlay while `hasError` is true. */
export function useFieldFocusBorder(hasError: boolean) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const focusProgress = useSharedValue(0);

  useEffect(() => {
    const target = focused && !hasError ? 1 : 0;
    focusProgress.set(reduceMotion ? target : withTiming(target, { duration: resolveDuration(Duration.fast, reduceMotion) }));
  }, [focused, hasError, reduceMotion, focusProgress]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: focusProgress.get() }));

  return {
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    baseBorderColor: hasError ? theme.danger : theme.border,
    focusBorderColor: theme.primary,
    overlayStyle,
  };
}

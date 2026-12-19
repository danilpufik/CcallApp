import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import type { StyleProp, TextStyle } from 'react-native';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { Duration } from '@/constants/motion';
import { tweenValue } from '@/lib/tween';

type AnimatedNumberProps = {
  value: number;
  /** Localizes the in-flight number to a display string on every frame
   * (e.g. `(n) => formatNumber(n, language)`) — this component never
   * formats numbers itself. */
  format: (n: number) => string;
  type?: ThemedTextProps['type'];
  themeColor?: ThemedTextProps['themeColor'];
  numeric?: boolean;
  style?: StyleProp<TextStyle>;
  /** Caps Dynamic Type scaling — for a number that sits inside a
   * geometrically fixed container (e.g. the calorie ring), so it can't
   * grow past the space actually available for it. */
  maxFontSizeMultiplier?: number;
};

/**
 * A `ThemedText` that smoothly counts from the previous `value` to a new
 * one whenever it CHANGES — never on first mount (there's no previous
 * value to count up from that would mean anything). Plain
 * `requestAnimationFrame`, not Reanimated: the formatted string has to be
 * recomputed in JS on every frame anyway (locale-aware formatting can't
 * run on the UI thread), so a worklet buys nothing here.
 */
export function AnimatedNumber({ value, format, type, themeColor, numeric = true, style, maxFontSizeMultiplier }: AnimatedNumberProps) {
  const reduceMotion = useReducedMotion();
  const [displayed, setDisplayed] = useState(value);
  // Mirrors `displayed` on every frame — NOT the animation's original
  // start value — so an interruption mid-flight (value changes again
  // before the current tween finishes) continues smoothly from wherever
  // it visually is, instead of jumping back to the old start point.
  const currentRef = useRef(value);
  const hasMountedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      currentRef.current = value;
      return;
    }
    if (value === currentRef.current) {
      return;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    // Reduce motion: the render below already shows `value` directly (see
    // `shown`) — just keep the ref in sync for the next change, no tween,
    // no setState here (a same-tick setState-in-effect is exactly what
    // React Compiler's lint rule flags as a cascading-render risk).
    if (reduceMotion) {
      currentRef.current = value;
      return;
    }

    const from = currentRef.current;
    const to = value;
    const totalMs = Duration.base;
    const startTime = Date.now();
    const step = () => {
      const t = (Date.now() - startTime) / totalMs;
      const next = tweenValue(from, to, t);
      currentRef.current = next;
      setDisplayed(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, reduceMotion]);

  // Reduce motion bypasses the tween entirely — the displayed value is
  // always exactly `value`, updated by the normal render/props flow.
  const shown = reduceMotion ? value : displayed;

  return (
    <ThemedText type={type} themeColor={themeColor} numeric={numeric} style={style} maxFontSizeMultiplier={maxFontSizeMultiplier}>
      {format(shown)}
    </ThemedText>
  );
}

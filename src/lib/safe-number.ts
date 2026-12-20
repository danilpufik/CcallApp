/** A finite number, or `fallback` for NaN/±Infinity/non-numbers — the one
 * guard to apply right where a computed value is about to become a native
 * prop (an SVG attribute, an animated style, a `strokeDasharray`): on iOS a
 * non-finite float reaching that boundary can crash the native layer
 * outright, not just render wrong like it would on web.
 *
 * Carries 'worklet' (same convention as `ring-geometry.ts`'s `computeRing`)
 * so it can be called from inside a `useAnimatedStyle`/`useAnimatedProps`
 * worklet on the UI thread, not just from plain JS. */
export function safeNumber(value: number, fallback = 0): number {
  'worklet';
  return Number.isFinite(value) ? value : fallback;
}

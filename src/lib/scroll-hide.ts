export const SCROLL_HIDE_THRESHOLD = 12;

/** Whether a sticky button should stay visible, given how far the scroll
 * position moved since the last sample. A small jitter (|delta| under the
 * threshold) never flips the decision — only a deliberate scroll does —
 * and scrolling back to (or starting at) the very top always reveals it
 * again.
 *
 * Plain JS, no `'worklet'` directive: `useStickyButtonMotion`'s `onScroll`
 * calls this from a plain JS-thread handler, not a
 * `useAnimatedScrollHandler` worklet — that worklet version is what crashed
 * the app on iOS (Expo Go, Reanimated 4 + Fabric) on the first downward
 * scroll, which is why the handler itself moved off the UI thread. */
export function resolveStickyVisible(previousY: number, currentY: number, currentlyVisible: boolean, threshold: number = SCROLL_HIDE_THRESHOLD): boolean {
  if (currentY <= 0) {
    return true;
  }
  const delta = currentY - previousY;
  if (delta > threshold) {
    return false;
  }
  if (delta < -threshold) {
    return true;
  }
  return currentlyVisible;
}

export const SCROLL_HIDE_THRESHOLD = 12;

/** Whether a sticky button should stay visible, given how far the scroll
 * position moved since the last sample. A small jitter (|delta| under the
 * threshold) never flips the decision — only a deliberate scroll does —
 * and scrolling back to (or starting at) the very top always reveals it
 * again. Marked `worklet` so it can be called directly from a
 * `useAnimatedScrollHandler` callback on the UI thread. */
export function resolveStickyVisible(previousY: number, currentY: number, currentlyVisible: boolean, threshold: number = SCROLL_HIDE_THRESHOLD): boolean {
  'worklet';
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

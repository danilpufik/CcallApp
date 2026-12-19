// The "why this app" feature lines are the first thing to give up space on
// a short screen: all 3 rows need real room (>=760pt), 2 rows fit down to
// 640pt, and below that the block hides entirely rather than risk pushing
// the buttons past the fold.
const FEATURES_FULL_HEIGHT_THRESHOLD = 760;
const FEATURES_COMPACT_HEIGHT_THRESHOLD = 640;

/** How many "why this app" feature rows the welcome screen can show.
 *
 * `fontScale` (from `useWindowDimensions()`) matters as much as `height`
 * here: a larger system font makes the subtitle/feature text taller
 * without `height` itself changing, so a big `fontScale` is treated as if
 * the screen were that much shorter — the thresholds below then reflect
 * how much vertical room is actually left, not just the raw pixel height. */
export function featureRowsForHeight(height: number, fontScale = 1): 0 | 2 | 3 {
  const effectiveHeight = height / Math.max(1, fontScale);
  if (effectiveHeight >= FEATURES_FULL_HEIGHT_THRESHOLD) {
    return 3;
  }
  if (effectiveHeight >= FEATURES_COMPACT_HEIGHT_THRESHOLD) {
    return 2;
  }
  return 0;
}

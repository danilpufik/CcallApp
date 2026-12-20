import { MAX_SAFE_PACE_KG_PER_WEEK } from '@/lib/calorieMath';

export type PaceZone = 'none' | 'slow' | 'comfortable' | 'fast' | 'capped';

const SLOW_MAX_KG_PER_WEEK = 0.25;
const COMFORTABLE_MAX_KG_PER_WEEK = 0.75;

/** The pace-scale card's domain: the marker/segment widths map
 * `[0, PACE_SCALE_MAX_KG_PER_WEEK]` onto the full width of the bar — set a
 * quarter past the safe cap so the "too fast" zone reads as a real band,
 * not a hairline at the very edge. */
export const PACE_SCALE_MAX_KG_PER_WEEK = MAX_SAFE_PACE_KG_PER_WEEK * 1.25;

/** Which zone a requested weight-change pace falls into — thresholds share
 * `calorieMath.ts`'s own safe-pace cap rather than duplicating the number.
 * `0`/negative/non-finite (no real goal yet, or goal === current weight)
 * reads as `'none'`, not `'slow'`. */
export function getPaceZone(paceKgPerWeek: number): PaceZone {
  if (!Number.isFinite(paceKgPerWeek) || paceKgPerWeek <= 0) {
    return 'none';
  }
  if (paceKgPerWeek <= SLOW_MAX_KG_PER_WEEK) {
    return 'slow';
  }
  if (paceKgPerWeek <= COMFORTABLE_MAX_KG_PER_WEEK) {
    return 'comfortable';
  }
  if (paceKgPerWeek <= MAX_SAFE_PACE_KG_PER_WEEK) {
    return 'fast';
  }
  return 'capped';
}

/** 0..1 position of the pace marker along the scale bar. */
export function paceMarkerFraction(paceKgPerWeek: number): number {
  if (!Number.isFinite(paceKgPerWeek) || paceKgPerWeek <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, paceKgPerWeek / PACE_SCALE_MAX_KG_PER_WEEK));
}

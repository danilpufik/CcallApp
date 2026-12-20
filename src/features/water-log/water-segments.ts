export interface WaterSegments {
  count: number;
  /** The actual per-segment size — equal to the input `stepMl` unless the
   * goal needed more segments than `maxSegments` allows, in which case every
   * segment grows so `count` segments still span the whole goal exactly. */
  stepMl: number;
  /** One 0..1 fill fraction per segment, oldest (bottom of the goal) first —
   * all `count` segments are equal width; only the fraction (fill amount)
   * is ever partial, never the segment's own size. */
  fractions: number[];
  goalReached: boolean;
  remainingMl: number;
}

const DEFAULT_MAX_SEGMENTS = 16;

type BuildWaterSegmentsInput = {
  totalMl: number;
  goalMl: number;
  stepMl: number;
  maxSegments?: number;
};

/** Builds the "склянки" bar's segment data from a raw total/goal/step —
 * never throws or returns NaN, even for a missing goal/step or a garbage
 * (negative/NaN/Infinity) input; the caller (and its styles) can always
 * trust the result. */
export function buildWaterSegments({ totalMl, goalMl, stepMl, maxSegments = DEFAULT_MAX_SEGMENTS }: BuildWaterSegmentsInput): WaterSegments {
  const safeTotal = Number.isFinite(totalMl) && totalMl > 0 ? totalMl : 0;
  const safeGoal = Number.isFinite(goalMl) ? goalMl : 0;
  const safeStep = Number.isFinite(stepMl) ? stepMl : 0;

  if (safeGoal <= 0 || safeStep <= 0) {
    return { count: 0, stepMl: 0, fractions: [], goalReached: false, remainingMl: 0 };
  }

  const rawCount = Math.ceil(safeGoal / safeStep);
  const count = Math.min(Math.max(rawCount, 1), maxSegments);
  const effectiveStep = rawCount > maxSegments ? safeGoal / maxSegments : safeStep;

  const goalReached = safeTotal >= safeGoal;

  // A goal that isn't a whole multiple of the step (3300 / 250 = 13.2 -> 14
  // segments) would otherwise leave the last segment partly empty at the very
  // moment the goal is reached — so once reached, every segment shows full.
  const fractions: number[] = [];
  for (let i = 0; i < count; i++) {
    const segmentFloor = i * effectiveStep;
    fractions.push(goalReached ? 1 : Math.max(0, Math.min(1, (safeTotal - segmentFloor) / effectiveStep)));
  }

  return {
    count,
    stepMl: effectiveStep,
    fractions,
    goalReached,
    remainingMl: Math.max(0, safeGoal - safeTotal),
  };
}

/**
 * Target fill ratio (0 or 1) for the segment at `index` (0-based) of a
 * `StepProgress` with `current` (1-based) as the active step — segments up
 * to and including the active one are fully filled (the active one's fill
 * is what animates in from 0 on this step's own first mount; everything
 * after stays empty). */
export function segmentFill(index: number, current: number): number {
  return index < current ? 1 : 0;
}

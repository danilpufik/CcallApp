export interface ProgressRatio {
  /** Clamped to [0, 100] — the fill width as a percentage. */
  widthPercent: number;
  /** True only when there IS a target (target > 0) and consumed exceeds it
   * — a target of 0 means "no goal set", not "already over budget". */
  isOver: boolean;
}

export function computeProgressRatio(consumed: number, target: number): ProgressRatio {
  const ratio = target > 0 ? consumed / target : 0;
  const widthPercent = Math.max(0, Math.min(100, ratio * 100));
  const isOver = target > 0 && consumed > target;
  return { widthPercent, isOver };
}

export type ProgressBarVariant = 'primary' | 'protein' | 'carbs' | 'fat';

/**
 * Which theme color key the fill should use. `overTargetDanger` is the
 * per-call opt-out (default `true` at the component level) — when `false`,
 * the bar keeps its `variant` color even over target (the width is still
 * clamped to 100% by computeProgressRatio, so there's no visual overflow,
 * just no red warning either).
 */
export function resolveFillColorKey(
  variant: ProgressBarVariant,
  isOver: boolean,
  overTargetDanger: boolean
): ProgressBarVariant | 'danger' {
  return isOver && overTargetDanger ? 'danger' : variant;
}

export interface CalorieSummary {
  /** 'none' when no target is set (target <= 0) — the caller hides the
   * remaining/over line entirely rather than showing a meaningless 0. */
  state: 'none' | 'left' | 'over';
  value: number;
}

/** Equality (consumed === target) counts as 'left' with value 0 — "right on
 * target" reads as "nothing left", not "over by 0". */
export function getCalorieSummary(consumed: number, target: number): CalorieSummary {
  if (target <= 0) {
    return { state: 'none', value: 0 };
  }
  if (consumed <= target) {
    return { state: 'left', value: target - consumed };
  }
  return { state: 'over', value: consumed - target };
}

/** Clamped ease-out cubic — the one curve used for every value "tween" in
 * this app (appearances, fills, counters). */
export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/** Eased linear interpolation from `from` to `to`. `t` outside [0, 1] snaps
 * to the corresponding endpoint EXACTLY (no float drift at the end of an
 * animation) rather than extrapolating past it. */
export function tweenValue(from: number, to: number, t: number): number {
  if (t >= 1) {
    return to;
  }
  if (t <= 0) {
    return from;
  }
  return from + (to - from) * easeOutCubic(t);
}

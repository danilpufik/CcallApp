import { safeNumber } from './safe-number';

export interface ChartBox {
  width: number;
  height: number;
  padX: number;
  padY: number;
}

/** Linear interpolation from a domain to a range. `domainMin === domainMax`
 * (every value identical) can't divide by zero — returns the midpoint of
 * the range instead, which is also the sensible fallback for a flat series. */
export function scaleLinear(value: number, domainMin: number, domainMax: number, rangeMin: number, rangeMax: number): number {
  if (domainMax === domainMin) {
    return (rangeMin + rangeMax) / 2;
  }
  const t = (value - domainMin) / (domainMax - domainMin);
  return rangeMin + t * (rangeMax - rangeMin);
}

export interface LineChartPoint {
  x: number;
  y: number;
}

export interface LineChartResult {
  points: LineChartPoint[];
  goalY: number | null;
  yMin: number;
  yMax: number;
  /** 3 equally spaced horizontal reference lines, interior to the plot
   * (at 25/50/75% — never flush with the top/bottom edges). */
  gridYs: number[];
}

const DOMAIN_PADDING_RATIO = 0.08;
const FLAT_DOMAIN_PADDING = 0.5;

/** Pure geometry for a line/point chart (e.g. WeightChart) — no React, no
 * SVG, just pixel coordinates. The Y domain includes `goal` (when given) so
 * a goal line drawn outside the data's own min/max is never clipped. */
export function computeLineChart(values: number[], goal: number | null, box: ChartBox): LineChartResult {
  const domainValues = goal !== null ? [...values, goal] : values;
  const rawMin = Math.min(...domainValues);
  const rawMax = Math.max(...domainValues);
  const span = rawMax - rawMin;
  const yMin = span === 0 ? rawMin - FLAT_DOMAIN_PADDING : rawMin - span * DOMAIN_PADDING_RATIO;
  const yMax = span === 0 ? rawMax + FLAT_DOMAIN_PADDING : rawMax + span * DOMAIN_PADDING_RATIO;

  const { width, height, padX, padY } = box;
  const plotTop = padY;
  const plotBottom = height - padY;

  const points = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : scaleLinear(index, 0, values.length - 1, padX, width - padX);
    const y = scaleLinear(value, yMin, yMax, plotBottom, plotTop);
    return { x, y };
  });

  const goalY = goal !== null ? scaleLinear(goal, yMin, yMax, plotBottom, plotTop) : null;
  const gridYs = [0.25, 0.5, 0.75].map((fraction) => plotTop + fraction * (plotBottom - plotTop));

  return { points, goalY, yMin, yMax, gridYs };
}

export interface BarChartBar {
  x: number;
  y: number;
  width: number;
  height: number;
  isOver: boolean;
}

export interface BarChartResult {
  bars: BarChartBar[];
  targetY: number | null;
  maxValue: number;
}

const BAR_WIDTH_RATIO = 0.6;
const MIN_BAR_WIDTH = 1;
/** A handful of days of data would otherwise stretch to fill the whole
 * plot width into a few giant blocks — past this width the bar stops
 * growing and the group centers itself in the remaining space instead. */
const MAX_BAR_WIDTH = 48;

/** `over` only when there IS a target (target > 0) and the value exceeds it
 * by more than `tolerancePercent` — exactly at the tolerance boundary
 * (110% by default) still counts as `normal`. */
export function classifyBar(value: number, target: number, tolerancePercent = 10): 'normal' | 'over' {
  if (target <= 0) {
    return 'normal';
  }
  return value > target * (1 + tolerancePercent / 100) ? 'over' : 'normal';
}

/** Pure geometry for a bar chart (e.g. CaloriesBarChart). `maxValue` always
 * includes the target and a floor of 1 (never zero), so a chart with only
 * zero-value bars and no target still has a well-defined scale. */
export function computeBarChart(values: number[], target: number, box: ChartBox): BarChartResult {
  const maxValue = Math.max(...values, target, 1);
  const { width, height, padX, padY } = box;
  const plotWidth = width - padX * 2;
  const plotHeight = height - padY * 2;
  const n = values.length;
  const barSlot = n > 0 ? plotWidth / n : plotWidth;
  const barWidth = Math.min(MAX_BAR_WIDTH, Math.max(MIN_BAR_WIDTH, barSlot * BAR_WIDTH_RATIO));
  // Once the bar hits its cap, its slot shrinks to match (keeping the same
  // width:gap ratio) instead of staying stretched across the full plot
  // width — the group below re-centers in whatever space that frees up.
  const effectiveSlot = Math.min(barSlot, barWidth / BAR_WIDTH_RATIO);
  const groupWidth = n * effectiveSlot;
  const groupOffsetX = Math.max(0, (plotWidth - groupWidth) / 2);

  const bars = values.map((value, index) => {
    const barHeight = Math.max(0, (value / maxValue) * plotHeight);
    const x = padX + groupOffsetX + index * effectiveSlot + (effectiveSlot - barWidth) / 2;
    const y = padY + plotHeight - barHeight;
    return { x, y, width: barWidth, height: barHeight, isOver: classifyBar(value, target) === 'over' };
  });

  const targetY = target > 0 ? padY + plotHeight - (target / maxValue) * plotHeight : null;

  return { bars, targetY, maxValue };
}

export interface WeightBar {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WeightBarsResult {
  bars: WeightBar[];
  goalY: number | null;
}

const WEIGHT_DOMAIN_PADDING_BELOW_RATIO = 0.35;
const WEIGHT_DOMAIN_PADDING_ABOVE_RATIO = 0.05;
const WEIGHT_BAR_WIDTH_RATIO = 0.58;
const WEIGHT_MIN_BAR_WIDTH = 1;
const WEIGHT_MAX_BAR_WIDTH = 48;
/** The shortest bar is never shorter than this, so the lowest value in a
 * series is always a visible sliver, never an invisible 0px line — in
 * practice the 35%-below-min domain padding already keeps every bar well
 * above this floor; it only matters for a maximally degenerate input. */
const WEIGHT_MIN_BAR_HEIGHT = 3;

/** Pure geometry for a bar chart whose values are NOT zero-based (e.g.
 * body weight) — unlike `computeBarChart`, the Y domain is a cropped band
 * around the data (and `goal`, so a goal outside the data range is never
 * clipped), not [0, max]. A flat series (every value, and `goal` if given,
 * identical) falls back to +/-0.5 padding, same as `computeLineChart`, and
 * every bar renders at the same height. Every returned number is passed
 * through `safeNumber` — this is the last stop before these become native
 * SVG props, so a NaN/Infinity anywhere upstream (bad data, a degenerate
 * domain) can never reach them. */
export function computeWeightBars(values: number[], goal: number | null, box: ChartBox): WeightBarsResult {
  const domainValues = goal !== null ? [...values, goal] : values;
  const rawMin = Math.min(...domainValues);
  const rawMax = Math.max(...domainValues);
  const span = rawMax - rawMin;
  const domainMin = span === 0 ? rawMin - FLAT_DOMAIN_PADDING : rawMin - span * WEIGHT_DOMAIN_PADDING_BELOW_RATIO;
  const domainMax = span === 0 ? rawMax + FLAT_DOMAIN_PADDING : rawMax + span * WEIGHT_DOMAIN_PADDING_ABOVE_RATIO;

  const { width, height, padX, padY } = box;
  const plotTop = padY;
  const plotBottom = height - padY;
  const plotWidth = width - padX * 2;
  const n = values.length;
  const barSlot = n > 0 ? plotWidth / n : plotWidth;
  const barWidth = Math.min(WEIGHT_MAX_BAR_WIDTH, Math.max(WEIGHT_MIN_BAR_WIDTH, barSlot * WEIGHT_BAR_WIDTH_RATIO));
  const effectiveSlot = Math.min(barSlot, barWidth / WEIGHT_BAR_WIDTH_RATIO);
  const groupWidth = n * effectiveSlot;
  const groupOffsetX = Math.max(0, (plotWidth - groupWidth) / 2);

  const bars = values.map((value, index) => {
    const x = padX + groupOffsetX + index * effectiveSlot + (effectiveSlot - barWidth) / 2;
    const rawY = scaleLinear(value, domainMin, domainMax, plotBottom, plotTop);
    const barHeight = Math.max(WEIGHT_MIN_BAR_HEIGHT, plotBottom - rawY);
    const y = plotBottom - barHeight;
    return { x: safeNumber(x), y: safeNumber(y), width: safeNumber(barWidth), height: safeNumber(barHeight) };
  });

  const goalY = goal !== null ? safeNumber(scaleLinear(goal, domainMin, domainMax, plotBottom, plotTop)) : null;

  return { bars, goalY };
}

export interface GroupableChartPoint {
  key: string;
  value: number;
}

/** Compresses `points` down to at most `maxCount` (nearly) equal-sized,
 * left-to-right groups when there are more than that many — e.g. a 30-day
 * period's one-bucket-per-day weight series would otherwise render 30
 * slivers. Each group's value is the mean of its members; its `key` is its
 * last (most recent) member's, since that's what date labels read off of.
 * Deterministic index-range splitting, never date arithmetic, so it works
 * for any bucket size (daily/weekly/monthly) the same way. */
export function groupChartPoints(points: GroupableChartPoint[], maxCount: number): GroupableChartPoint[] {
  if (points.length <= maxCount || maxCount <= 0) {
    return points;
  }
  const groups: GroupableChartPoint[] = [];
  for (let i = 0; i < maxCount; i++) {
    const start = Math.floor((i * points.length) / maxCount);
    const end = Math.floor(((i + 1) * points.length) / maxCount);
    const slice = points.slice(start, end);
    const average = slice.reduce((sum, point) => sum + point.value, 0) / slice.length;
    groups.push({ key: slice[slice.length - 1]!.key, value: average });
  }
  return groups;
}

/** Picks up to `count` items evenly spread across `items`, always including
 * the first and last — e.g. choosing which of 14 bars get a date label
 * underneath. Returns fewer than `count` only when evenly-spaced indices
 * collide (a short list), never a duplicate. */
export function pickEvenlySpaced<T>(items: T[], count: number): T[] {
  if (count <= 0 || items.length === 0) {
    return [];
  }
  if (items.length <= count) {
    return items;
  }
  const indices = new Set<number>();
  for (let i = 0; i < count; i++) {
    const index = count === 1 ? items.length - 1 : Math.round((i * (items.length - 1)) / (count - 1));
    indices.add(index);
  }
  return [...indices].sort((a, b) => a - b).map((index) => items[index]!);
}

/** Total length of the polyline through `points` — the sum of each
 * consecutive segment's length. Used to size an SVG `strokeDasharray` so a
 * line can "draw" itself from `strokeDashoffset: length` down to `0`.
 * Fewer than 2 points has no segments to sum, so it's 0. */
export function polylineLength(points: LineChartPoint[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    length += Math.sqrt(dx * dx + dy * dy);
  }
  return length;
}

/** Charts measure their own container via `onLayout` instead of using a
 * fixed viewBox width — a fixed width "letterboxes" on a wide (web)
 * container, since the SVG's default `preserveAspectRatio` scales the
 * whole viewBox uniformly to fit the (fixed) height, leaving the chart
 * narrower than its label row above/below it. */
export const MIN_CHART_WIDTH = 200;

/** Clamps a raw `onLayout` measurement to a sane floor — a layout fired
 * before the container has a real size (0) or an absurdly narrow sliver
 * must never produce a degenerate/invisible chart. */
export function resolveChartWidth(measuredWidth: number): number {
  return Math.max(MIN_CHART_WIDTH, measuredWidth);
}

/** Short localized weekday ("Mon") for a daily bucket key ('YYYY-MM-DD'),
 * capitalized. Returns null for a non-daily key (e.g. 'YYYY-MM') or
 * anything Intl can't format, rather than throwing — the caller falls back
 * to formatChartLabel's start/end-date labels in that case. Built from UTC
 * components, never the machine's local timezone. */
export function weekdayShort(dateKey: string, language: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    return null;
  }
  try {
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    const formatted = new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' }).format(date);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return null;
  }
}

import {
  classifyBar,
  computeBarChart,
  computeLineChart,
  computeWeightBars,
  groupChartPoints,
  MIN_CHART_WIDTH,
  pickEvenlySpaced,
  polylineLength,
  resolveChartWidth,
  scaleLinear,
  weekdayShort,
} from './chart-geometry';

describe('scaleLinear', () => {
  it('maps the midpoint of the domain to the midpoint of the range', () => {
    expect(scaleLinear(5, 0, 10, 0, 100)).toBe(50);
  });

  it('maps the domain endpoints to the range endpoints', () => {
    expect(scaleLinear(0, 0, 10, 0, 100)).toBe(0);
    expect(scaleLinear(10, 0, 10, 0, 100)).toBe(100);
  });

  it('returns the midpoint of the range when the domain is a single point', () => {
    expect(scaleLinear(5, 7, 7, 0, 100)).toBe(50);
  });

  it('handles an inverted range (rangeMin > rangeMax)', () => {
    expect(scaleLinear(5, 0, 10, 100, 0)).toBe(50);
  });
});

describe('computeLineChart', () => {
  const box = { width: 100, height: 50, padX: 10, padY: 5 };

  it('hand-computed: 3 values, no goal — 8% padding on the Y domain, evenly spaced X', () => {
    const result = computeLineChart([10, 20, 30], null, box);
    // span = 20, padding = 1.6 -> yMin 8.4, yMax 31.6
    expect(result.yMin).toBeCloseTo(8.4, 9);
    expect(result.yMax).toBeCloseTo(31.6, 9);
    expect(result.points[0].x).toBe(10);
    expect(result.points[1].x).toBe(50);
    expect(result.points[2].x).toBe(90);
    expect(result.points[0].y).toBeCloseTo(42.241379310344826, 9);
    expect(result.points[1].y).toBeCloseTo(25, 9);
    expect(result.points[2].y).toBeCloseTo(7.758620689655174, 9);
    expect(result.goalY).toBeNull();
    expect(result.gridYs).toEqual([15, 25, 35]);
  });

  it('falls back to +/-0.5 padding when every value is identical (span 0)', () => {
    const result = computeLineChart([10, 10], null, box);
    expect(result.yMin).toBe(9.5);
    expect(result.yMax).toBe(10.5);
    // Both values land exactly mid-plot since they equal the domain's midpoint.
    expect(result.points[0].y).toBe(25);
    expect(result.points[1].y).toBe(25);
  });

  it('centers a single point horizontally and vertically', () => {
    const result = computeLineChart([42], null, box);
    expect(result.points).toEqual([{ x: 50, y: 25 }]);
  });

  it('includes the goal in the Y domain, so a goal outside the data range is never clipped', () => {
    const result = computeLineChart([10, 20], 5, box);
    // domain values [10, 20, 5] -> span 15, padding 1.2 -> yMin 3.8, yMax 21.2
    expect(result.yMin).toBeCloseTo(3.8, 9);
    expect(result.yMax).toBeCloseTo(21.2, 9);
    expect(result.goalY).toBeCloseTo(42.241379310344826, 9);
  });
});

describe('classifyBar', () => {
  it('is "normal" exactly at the 110% tolerance boundary', () => {
    // 100 * 1.1 is 110.00000000000001 in IEEE754 — comparing against the
    // same expression (not the literal 110) so this actually exercises the
    // ">" vs ">=" boundary rather than missing it by a float rounding hair.
    expect(classifyBar(100 * 1.1, 100)).toBe('normal');
  });

  it('is "over" just past the boundary', () => {
    expect(classifyBar(110.0001, 100)).toBe('over');
  });

  it('is "normal" for any value when target is 0 or negative', () => {
    expect(classifyBar(5, 0)).toBe('normal');
    expect(classifyBar(5, -10)).toBe('normal');
  });

  it('is "normal" for a value at or below target', () => {
    expect(classifyBar(100, 100)).toBe('normal');
    expect(classifyBar(50, 100)).toBe('normal');
  });
});

describe('computeBarChart', () => {
  const box = { width: 100, height: 50, padX: 10, padY: 5 };

  it('hand-computed: 3 bars, one over target', () => {
    const result = computeBarChart([50, 80, 120], 100, box);
    expect(result.maxValue).toBe(120);
    expect(result.bars[0]).toEqual({ x: 15.333333333333334, y: 28.333333333333332, width: 16, height: 16.666666666666668, isOver: false });
    expect(result.bars[1]).toEqual({ x: 42.00000000000001, y: 18.333333333333336, width: 16, height: 26.666666666666664, isOver: false });
    expect(result.bars[2]).toEqual({ x: 68.66666666666667, y: 5, width: 16, height: 40, isOver: true });
    expect(result.targetY).toBeCloseTo(11.666666666666664, 9);
  });

  it('maxValue is never below 1 even with all-zero values and no target', () => {
    const result = computeBarChart([0, 0], 0, box);
    expect(result.maxValue).toBe(1);
    expect(result.targetY).toBeNull();
  });

  it('caps bar width on a wide chart with few points and centers the group, instead of stretching 3 giant bars across the full width', () => {
    const wideBox = { width: 300, height: 50, padX: 10, padY: 5 };
    const result = computeBarChart([50, 80, 120], 100, wideBox);
    // plotWidth = 280; uncapped each bar would be (280/3)*0.6 ≈ 56 wide.
    result.bars.forEach((bar) => expect(bar.width).toBe(48));
    // Group of 3 bars at their capped width+gap sits centered, not spread
    // edge-to-edge across the full 280px plot width.
    const groupLeft = result.bars[0]!.x;
    const groupRight = result.bars[2]!.x + result.bars[2]!.width;
    expect(groupLeft).toBeGreaterThan(10);
    expect(groupRight).toBeLessThan(290);
    expect(groupLeft - 10).toBeCloseTo(290 - groupRight, 5);
  });

  it('is unaffected by the cap for many points (bars already narrower than the cap)', () => {
    const wideBox = { width: 300, height: 50, padX: 10, padY: 5 };
    const values = Array.from({ length: 14 }, () => 50);
    const result = computeBarChart(values, 100, wideBox);
    result.bars.forEach((bar) => expect(bar.width).toBeLessThan(48));
    // No group-centering offset kicks in here — slots still evenly fill the
    // whole plot width, same as before this change, with the last bar's
    // trailing gap ending flush with the right edge.
    const plotLeft = 10;
    const plotRight = 10 + (300 - 10 * 2);
    const lastBar = result.bars[result.bars.length - 1]!;
    expect(result.bars[0]!.x).toBeGreaterThan(plotLeft);
    expect(lastBar.x + lastBar.width).toBeLessThan(plotRight);
  });
});

describe('computeWeightBars', () => {
  const box = { width: 100, height: 50, padX: 10, padY: 5 };

  it('hand-computed: 3 values, no goal — cropped domain (-35%/+5% of span), bars at their scaled height', () => {
    const result = computeWeightBars([10, 20, 30], null, box);
    // span 20 -> domainMin 3, domainMax 31
    expect(result.bars[0]).toEqual({ x: 15.600000000000001, y: 35, width: 15.466666666666667, height: 10 });
    expect(result.bars[1]).toEqual({ x: 42.26666666666667, y: 20.714285714285715, width: 15.466666666666667, height: 24.285714285714285 });
    expect(result.bars[2]).toEqual({ x: 68.93333333333334, y: 6.428571428571431, width: 15.466666666666667, height: 38.57142857142857 });
    expect(result.goalY).toBeNull();
  });

  it('falls back to +/-0.5 padding for a flat series, so every bar is the same height', () => {
    const result = computeWeightBars([20, 20], null, box);
    expect(result.bars[0].height).toBe(20);
    expect(result.bars[1].height).toBe(20);
    expect(result.bars[0].height).toBe(result.bars[1].height);
  });

  it('includes a goal below the data in the domain, so it is never clipped', () => {
    const result = computeWeightBars([10, 20], 5, box);
    expect(result.goalY).toBeCloseTo(35, 9);
    expect(result.bars[0].height).toBeCloseTo(19.523809523809526, 9);
    expect(result.bars[1].height).toBeCloseTo(38.57142857142857, 9);
  });

  it('includes a goal above the data in the domain, so it is never clipped', () => {
    const result = computeWeightBars([10, 20], 30, box);
    expect(result.goalY).toBeCloseTo(6.428571428571429, 9);
  });

  it('renders a single value centered, without crashing', () => {
    const result = computeWeightBars([70], null, box);
    expect(result.bars).toHaveLength(1);
    expect(Number.isFinite(result.bars[0].x)).toBe(true);
    expect(Number.isFinite(result.bars[0].height)).toBe(true);
  });

  it('floors a bar at the minimum visible height instead of letting it collapse to 0', () => {
    // height 10, padY 5 -> plotTop === plotBottom === 5: a fully degenerate
    // plot range where every value would otherwise map to height 0.
    const degenerateBox = { width: 100, height: 10, padX: 10, padY: 5 };
    const result = computeWeightBars([10, 20], null, degenerateBox);
    expect(result.bars[0].height).toBe(3);
    expect(result.bars[1].height).toBe(3);
  });

  it('never returns NaN/Infinity to a caller, even when a value is NaN', () => {
    const result = computeWeightBars([70, NaN, 72], null, box);
    for (const bar of result.bars) {
      expect(Number.isFinite(bar.x)).toBe(true);
      expect(Number.isFinite(bar.y)).toBe(true);
      expect(Number.isFinite(bar.width)).toBe(true);
      expect(Number.isFinite(bar.height)).toBe(true);
    }
  });
});

describe('groupChartPoints', () => {
  it('passes small lists through unchanged', () => {
    const points = [{ key: 'a', value: 1 }, { key: 'b', value: 2 }];
    expect(groupChartPoints(points, 14)).toBe(points);
  });

  it('is a no-op exactly at the limit', () => {
    const points = Array.from({ length: 14 }, (_, i) => ({ key: `d${i}`, value: i }));
    expect(groupChartPoints(points, 14)).toBe(points);
  });

  it('hand-computed: compresses 30 daily points into 14 groups, averaging each and keying by its last member', () => {
    const points = Array.from({ length: 30 }, (_, i) => ({ key: `d${i}`, value: i }));
    const result = groupChartPoints(points, 14);
    expect(result).toEqual([
      { key: 'd1', value: 0.5 },
      { key: 'd3', value: 2.5 },
      { key: 'd5', value: 4.5 },
      { key: 'd7', value: 6.5 },
      { key: 'd9', value: 8.5 },
      { key: 'd11', value: 10.5 },
      { key: 'd14', value: 13 },
      { key: 'd16', value: 15.5 },
      { key: 'd18', value: 17.5 },
      { key: 'd20', value: 19.5 },
      { key: 'd22', value: 21.5 },
      { key: 'd24', value: 23.5 },
      { key: 'd26', value: 25.5 },
      { key: 'd29', value: 28 },
    ]);
  });
});

describe('pickEvenlySpaced', () => {
  it('passes a list no longer than count through unchanged', () => {
    const items = [1, 2, 3];
    expect(pickEvenlySpaced(items, 4)).toBe(items);
  });

  it('is empty for an empty list', () => {
    expect(pickEvenlySpaced([], 4)).toEqual([]);
  });

  it('always includes the first and last item', () => {
    const items = Array.from({ length: 10 }, (_, i) => i);
    expect(pickEvenlySpaced(items, 4)).toEqual([0, 3, 6, 9]);
  });

  it('returns only the last item when count is 1', () => {
    const items = [1, 2, 3, 4, 5];
    expect(pickEvenlySpaced(items, 1)).toEqual([5]);
  });
});

describe('polylineLength', () => {
  it('is 0 for an empty list', () => {
    expect(polylineLength([])).toBe(0);
  });

  it('is 0 for a single point (no segments)', () => {
    expect(polylineLength([{ x: 5, y: 5 }])).toBe(0);
  });

  it('is the horizontal distance for 2 points on the same row', () => {
    expect(polylineLength([{ x: 0, y: 10 }, { x: 30, y: 10 }])).toBe(30);
  });

  it('is the Euclidean distance for 2 diagonal points', () => {
    expect(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }])).toBe(5);
  });

  it('sums each segment for more than 2 points', () => {
    expect(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 4 + 12 }])).toBe(5 + 12);
  });
});

describe('resolveChartWidth', () => {
  it('clamps an unmeasured (0) layout up to the minimum', () => {
    expect(resolveChartWidth(0)).toBe(MIN_CHART_WIDTH);
  });

  it('clamps a narrower-than-minimum measurement up to the minimum', () => {
    expect(resolveChartWidth(50)).toBe(MIN_CHART_WIDTH);
  });

  it('is exactly the minimum at the boundary', () => {
    expect(resolveChartWidth(MIN_CHART_WIDTH)).toBe(MIN_CHART_WIDTH);
  });

  it('passes through any measurement at or above the minimum', () => {
    expect(resolveChartWidth(500)).toBe(500);
  });
});

describe('weekdayShort', () => {
  it('returns the capitalized short weekday for a daily key', () => {
    expect(weekdayShort('2026-10-05', 'en')).toBe('Mon');
  });

  it('does not depend on the machine local timezone', () => {
    const originalTz = process.env.TZ;
    try {
      process.env.TZ = 'Pacific/Kiritimati';
      const plusFourteen = weekdayShort('2026-10-05', 'en');
      process.env.TZ = 'Etc/GMT+12';
      const minusTwelve = weekdayShort('2026-10-05', 'en');
      expect(plusFourteen).toBe('Mon');
      expect(minusTwelve).toBe('Mon');
    } finally {
      process.env.TZ = originalTz;
    }
  });

  it('returns null for a monthly (non-daily) key', () => {
    expect(weekdayShort('2026-10', 'en')).toBeNull();
  });

  it('returns null for garbage input instead of throwing', () => {
    expect(weekdayShort('not-a-date', 'en')).toBeNull();
  });
});

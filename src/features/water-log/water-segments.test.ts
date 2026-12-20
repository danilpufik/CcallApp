import { buildWaterSegments } from './water-segments';

describe('buildWaterSegments', () => {
  it('returns all-empty segments for 0 ml consumed', () => {
    const result = buildWaterSegments({ totalMl: 0, goalMl: 3300, stepMl: 250 });
    expect(result.count).toBe(14);
    expect(result.stepMl).toBe(250);
    expect(result.fractions.every((f) => f === 0)).toBe(true);
    expect(result.goalReached).toBe(false);
    expect(result.remainingMl).toBe(3300);
  });

  it('fills whole segments and leaves one partial segment', () => {
    const result = buildWaterSegments({ totalMl: 1650, goalMl: 3300, stepMl: 250 });
    expect(result.count).toBe(14);
    expect(result.fractions.slice(0, 6)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(result.fractions[6]).toBeCloseTo(0.6);
    expect(result.fractions.slice(7)).toEqual(new Array(7).fill(0));
    expect(result.goalReached).toBe(false);
    expect(result.remainingMl).toBe(1650);
  });

  it('handles an exact segment-boundary total with no partial fraction', () => {
    const result = buildWaterSegments({ totalMl: 1500, goalMl: 3300, stepMl: 250 });
    expect(result.fractions.slice(0, 6)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(result.fractions[6]).toBe(0);
  });

  it('caps every fraction at 1 and reports the goal reached when over target', () => {
    const result = buildWaterSegments({ totalMl: 4000, goalMl: 3300, stepMl: 250 });
    expect(result.fractions.every((f) => f === 1)).toBe(true);
    expect(result.goalReached).toBe(true);
    expect(result.remainingMl).toBe(0);
  });

  it('reports goalReached exactly at the goal (not just strictly over)', () => {
    const result = buildWaterSegments({ totalMl: 3300, goalMl: 3300, stepMl: 250 });
    expect(result.goalReached).toBe(true);
    expect(result.remainingMl).toBe(0);
  });

  it('keeps the original step when the goal is not an exact multiple of it', () => {
    // 3300 / 250 = 13.2 -> ceil -> 14 equal-sized segments, step untouched.
    const result = buildWaterSegments({ totalMl: 0, goalMl: 3300, stepMl: 250 });
    expect(result.count).toBe(14);
    expect(result.stepMl).toBe(250);
  });

  it('clamps to a single segment when the step is bigger than the goal', () => {
    const result = buildWaterSegments({ totalMl: 200, goalMl: 200, stepMl: 250 });
    expect(result.count).toBe(1);
    expect(result.stepMl).toBe(250);
    expect(result.fractions[0]).toBeCloseTo(0.8);
    expect(result.goalReached).toBe(true);
  });

  it('caps the segment count at 16 and grows the step to still span the whole goal', () => {
    const result = buildWaterSegments({ totalMl: 0, goalMl: 5000, stepMl: 250 });
    expect(result.count).toBe(16);
    expect(result.stepMl).toBe(312.5);
  });

  it('works for non-round imperial ml equivalents', () => {
    const result = buildWaterSegments({ totalMl: 1200, goalMl: 3000, stepMl: 237 });
    expect(result.count).toBe(13);
    expect(result.stepMl).toBe(237);
    expect(result.fractions.every((f) => f >= 0 && f <= 1)).toBe(true);
    expect(result.goalReached).toBe(false);
  });

  it('falls back to zero segments for a missing/invalid goal or step', () => {
    expect(buildWaterSegments({ totalMl: 1000, goalMl: 0, stepMl: 250 }).count).toBe(0);
    expect(buildWaterSegments({ totalMl: 1000, goalMl: -100, stepMl: 250 }).count).toBe(0);
    expect(buildWaterSegments({ totalMl: 1000, goalMl: 3300, stepMl: 0 }).count).toBe(0);
    expect(buildWaterSegments({ totalMl: 1000, goalMl: 3300, stepMl: -1 }).count).toBe(0);
    expect(buildWaterSegments({ totalMl: 1000, goalMl: NaN, stepMl: 250 }).count).toBe(0);
    expect(buildWaterSegments({ totalMl: 1000, goalMl: Infinity, stepMl: 250 }).count).toBe(0);
  });

  it('never produces NaN or negative values for garbage totalMl', () => {
    for (const totalMl of [NaN, -500, Infinity, -Infinity]) {
      const result = buildWaterSegments({ totalMl, goalMl: 3300, stepMl: 250 });
      expect(result.fractions.every((f) => Number.isFinite(f) && f >= 0)).toBe(true);
      expect(Number.isFinite(result.remainingMl)).toBe(true);
    }
  });
});

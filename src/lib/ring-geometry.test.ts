import { computeRing, ringProgress } from './ring-geometry';

describe('ringProgress', () => {
  it('divides consumed by target', () => {
    expect(ringProgress(100, 200)).toBeCloseTo(0.5);
  });

  it('is 0 when target is 0 (no division by zero)', () => {
    expect(ringProgress(100, 0)).toBe(0);
  });

  it('is 0 when target is negative', () => {
    expect(ringProgress(100, -200)).toBe(0);
  });

  it('clamps a negative consumed value to 0', () => {
    expect(ringProgress(-50, 200)).toBe(0);
  });

  it('is 0 for a NaN input', () => {
    expect(ringProgress(NaN, 200)).toBe(0);
    expect(ringProgress(100, NaN)).toBe(0);
  });

  it('is 0 for an Infinity input', () => {
    expect(ringProgress(Infinity, 200)).toBe(0);
    expect(ringProgress(100, Infinity)).toBe(0);
  });

  it('can exceed 1 when over target', () => {
    expect(ringProgress(300, 200)).toBeCloseTo(1.5);
  });
});

describe('computeRing', () => {
  const SIZE = 180;
  const STROKE = 14;

  it('is fully empty at progress 0', () => {
    const ring = computeRing(0, SIZE, STROKE);
    expect(ring.dashOffset).toBeCloseTo(ring.circumference);
    expect(ring.isOver).toBe(false);
    expect(ring.excess).toBe(0);
  });

  it('is half filled at progress 0.5', () => {
    const ring = computeRing(0.5, SIZE, STROKE);
    expect(ring.dashOffset).toBeCloseTo(ring.circumference / 2);
  });

  it('is fully filled at progress 1', () => {
    const ring = computeRing(1, SIZE, STROKE);
    expect(ring.dashOffset).toBeCloseTo(0);
    expect(ring.isOver).toBe(false);
  });

  it('stays fully filled (never overflows) past progress 1, flips isOver/excess', () => {
    const ring = computeRing(1.5, SIZE, STROKE);
    expect(ring.dashOffset).toBeCloseTo(0);
    expect(ring.isOver).toBe(true);
    expect(ring.excess).toBeCloseTo(0.5);
  });

  it('treats NaN as 0 progress', () => {
    const ring = computeRing(NaN, SIZE, STROKE);
    expect(ring.dashOffset).toBeCloseTo(ring.circumference);
    expect(ring.isOver).toBe(false);
  });

  it('treats Infinity as 0 progress, never an Infinity dashOffset', () => {
    const ring = computeRing(Infinity, SIZE, STROKE);
    expect(ring.dashOffset).toBeCloseTo(ring.circumference);
    expect(ring.isOver).toBe(false);
    expect(Number.isFinite(ring.dashOffset)).toBe(true);
  });

  it('treats a negative progress as 0', () => {
    const ring = computeRing(-0.3, SIZE, STROKE);
    expect(ring.dashOffset).toBeCloseTo(ring.circumference);
    expect(ring.isOver).toBe(false);
  });

  it('radius/circumference scale with size and strokeWidth', () => {
    const ring = computeRing(0, SIZE, STROKE);
    expect(ring.radius).toBeCloseTo((SIZE - STROKE) / 2);
    expect(ring.circumference).toBeCloseTo(2 * Math.PI * ring.radius);
  });
});

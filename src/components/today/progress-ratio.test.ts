import { computeProgressRatio } from './progress-ratio';

describe('computeProgressRatio', () => {
  it('returns 0% and not over when target is 0 (no goal set)', () => {
    expect(computeProgressRatio(500, 0)).toEqual({ widthPercent: 0, isOver: false });
  });

  it('computes a proportional width below target', () => {
    expect(computeProgressRatio(500, 2000)).toEqual({ widthPercent: 25, isOver: false });
  });

  it('is not over when consumed exactly equals target', () => {
    expect(computeProgressRatio(2000, 2000)).toEqual({ widthPercent: 100, isOver: false });
  });

  it('clamps width to 100 and flags isOver when consumed exceeds target', () => {
    expect(computeProgressRatio(2500, 2000)).toEqual({ widthPercent: 100, isOver: true });
  });

  it('clamps a negative consumed value to a width of 0, not negative', () => {
    expect(computeProgressRatio(-100, 2000)).toEqual({ widthPercent: 0, isOver: false });
  });

  it('is not over for a negative target (treated the same as no target)', () => {
    expect(computeProgressRatio(100, -50)).toEqual({ widthPercent: 0, isOver: false });
  });
});

import { computeProgressRatio, resolveFillColorKey, type ProgressBarVariant } from './progress-ratio';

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

  it('treats a NaN consumed value as 0, never producing a NaN width', () => {
    expect(computeProgressRatio(NaN, 2000)).toEqual({ widthPercent: 0, isOver: false });
  });

  it('treats an Infinity consumed value as 0, not an unclamped width', () => {
    expect(computeProgressRatio(Infinity, 2000)).toEqual({ widthPercent: 0, isOver: false });
  });
});

describe('resolveFillColorKey', () => {
  const variants: ProgressBarVariant[] = ['primary', 'protein', 'carbs', 'fat'];

  it.each(variants)('returns the variant itself when not over, regardless of overTargetDanger (%s)', (variant) => {
    expect(resolveFillColorKey(variant, false, true)).toBe(variant);
    expect(resolveFillColorKey(variant, false, false)).toBe(variant);
  });

  it.each(variants)('returns "danger" when over target and overTargetDanger is true (%s)', (variant) => {
    expect(resolveFillColorKey(variant, true, true)).toBe('danger');
  });

  it.each(variants)('keeps the variant color when over target but overTargetDanger is false (%s)', (variant) => {
    expect(resolveFillColorKey(variant, true, false)).toBe(variant);
  });
});

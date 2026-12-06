import { resolveDuration, staggerDelay, STAGGER_MAX_ITEMS } from './motion';

describe('resolveDuration', () => {
  it('returns the duration unchanged when motion is not reduced', () => {
    expect(resolveDuration(220, false)).toBe(220);
  });

  it('collapses to 0 when motion is reduced', () => {
    expect(resolveDuration(220, true)).toBe(0);
  });
});

describe('staggerDelay', () => {
  it('is 0 for the first item', () => {
    expect(staggerDelay(0, false)).toBe(0);
  });

  it('steps by 40ms per index below the cap', () => {
    expect(staggerDelay(3, false)).toBe(120);
  });

  it('caps exactly at STAGGER_MAX_ITEMS', () => {
    expect(staggerDelay(STAGGER_MAX_ITEMS, false)).toBe(STAGGER_MAX_ITEMS * 40);
  });

  it('does not grow past the cap for an index beyond it', () => {
    expect(staggerDelay(STAGGER_MAX_ITEMS + 1, false)).toBe(STAGGER_MAX_ITEMS * 40);
  });

  it('is 0 for a negative index', () => {
    expect(staggerDelay(-1, false)).toBe(0);
  });

  it('is 0 for a NaN index instead of throwing', () => {
    expect(staggerDelay(NaN, false)).toBe(0);
  });

  it('is 0 whenever motion is reduced, regardless of index', () => {
    expect(staggerDelay(5, true)).toBe(0);
  });
});

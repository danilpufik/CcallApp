import { ENTER_OFFSET, GLOW_BREATH_MS, GLOW_BREATH_RANGE, resolveDuration, SHAKE_OFFSET, Spring, staggerDelay, STAGGER_MAX_ITEMS } from './motion';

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

describe('Spring', () => {
  it.each(['press', 'pop', 'soft'] as const)('%s never wobbles loosely (damping >= 16)', (name) => {
    expect(Spring[name].damping).toBeGreaterThanOrEqual(16);
  });

  it.each(['press', 'pop', 'soft'] as const)('%s has finite, positive stiffness and mass', (name) => {
    expect(Spring[name].stiffness).toBeGreaterThan(0);
    expect(Spring[name].mass).toBeGreaterThan(0);
  });
});

describe('glow breathing tokens', () => {
  it('breathes slowly, not a quick flicker', () => {
    expect(GLOW_BREATH_MS).toBeGreaterThanOrEqual(3000);
  });

  it('range stays subtle (< 0.3 opacity swing)', () => {
    expect(GLOW_BREATH_RANGE).toBeGreaterThan(0);
    expect(GLOW_BREATH_RANGE).toBeLessThan(0.3);
  });
});

describe('ENTER_OFFSET', () => {
  it('is a small positive pixel offset', () => {
    expect(ENTER_OFFSET).toBeGreaterThan(0);
    expect(ENTER_OFFSET).toBeLessThan(40);
  });
});

describe('SHAKE_OFFSET', () => {
  it('is a small positive pixel offset', () => {
    expect(SHAKE_OFFSET).toBeGreaterThan(0);
    expect(SHAKE_OFFSET).toBeLessThan(20);
  });
});

import { resolveStickyVisible, SCROLL_HIDE_THRESHOLD } from './scroll-hide';

describe('resolveStickyVisible', () => {
  it('is always visible at (or above) the very top', () => {
    expect(resolveStickyVisible(50, 0, false)).toBe(true);
    expect(resolveStickyVisible(0, 0, false)).toBe(true);
  });

  it('hides once a downward scroll exceeds the threshold', () => {
    expect(resolveStickyVisible(100, 100 + SCROLL_HIDE_THRESHOLD + 1, true)).toBe(false);
  });

  it('shows again once an upward scroll exceeds the threshold', () => {
    expect(resolveStickyVisible(100, 100 - SCROLL_HIDE_THRESHOLD - 1, false)).toBe(true);
  });

  it('keeps the previous visibility for small jitters under the threshold', () => {
    expect(resolveStickyVisible(100, 100 + SCROLL_HIDE_THRESHOLD - 1, true)).toBe(true);
    expect(resolveStickyVisible(100, 100 + SCROLL_HIDE_THRESHOLD - 1, false)).toBe(false);
    expect(resolveStickyVisible(100, 100 - (SCROLL_HIDE_THRESHOLD - 1), true)).toBe(true);
    expect(resolveStickyVisible(100, 100 - (SCROLL_HIDE_THRESHOLD - 1), false)).toBe(false);
  });

  it('does not flip exactly at the threshold boundary', () => {
    expect(resolveStickyVisible(100, 100 + SCROLL_HIDE_THRESHOLD, true)).toBe(true);
    expect(resolveStickyVisible(100, 100 - SCROLL_HIDE_THRESHOLD, false)).toBe(false);
  });
});

import { featureRowsForHeight } from './welcome-layout';

describe('featureRowsForHeight', () => {
  it('shows 3 rows on a tall screen at default font scale', () => {
    expect(featureRowsForHeight(800)).toBe(3);
  });

  it('shows 2 rows in the compact band', () => {
    expect(featureRowsForHeight(700)).toBe(2);
  });

  it('hides the block on a short screen', () => {
    expect(featureRowsForHeight(600)).toBe(0);
  });

  it('defaults fontScale to 1 when omitted', () => {
    expect(featureRowsForHeight(800)).toBe(featureRowsForHeight(800, 1));
  });

  it('treats a large fontScale as a shorter effective screen', () => {
    // 800 / 1.5 ≈ 533 — below the compact threshold even though the raw
    // height alone would have shown all 3 rows.
    expect(featureRowsForHeight(800, 1.5)).toBe(0);
  });

  it('drops from 3 rows to 2 once fontScale eats into the full-height band', () => {
    // 900 / 1.3 ≈ 692 — still >= compact (640) but below full (760).
    expect(featureRowsForHeight(900, 1.3)).toBe(2);
  });

  it('never divides by less than 1 (a fontScale below 1 cannot grow the effective height)', () => {
    expect(featureRowsForHeight(700, 0.85)).toBe(featureRowsForHeight(700, 1));
  });

  it('is exact at the threshold boundaries', () => {
    expect(featureRowsForHeight(760)).toBe(3);
    expect(featureRowsForHeight(759)).toBe(2);
    expect(featureRowsForHeight(640)).toBe(2);
    expect(featureRowsForHeight(639)).toBe(0);
  });
});

import { matchesQuantityPreset, QUANTITY_PRESETS_G } from './quantity-presets';

describe('QUANTITY_PRESETS_G', () => {
  it('is the expected fixed list', () => {
    expect(QUANTITY_PRESETS_G).toEqual([50, 100, 150, 200, 250]);
  });
});

describe('matchesQuantityPreset', () => {
  it('matches a plain integer', () => {
    expect(matchesQuantityPreset('100', 100)).toBe(true);
  });

  it('matches a comma-decimal that resolves to the same number', () => {
    expect(matchesQuantityPreset('100,0', 100)).toBe(true);
  });

  it('does not match a different value', () => {
    expect(matchesQuantityPreset('150', 100)).toBe(false);
  });

  it('does not match empty or non-numeric text', () => {
    expect(matchesQuantityPreset('', 100)).toBe(false);
    expect(matchesQuantityPreset('abc', 100)).toBe(false);
  });

  it('does not match a near-miss decimal', () => {
    expect(matchesQuantityPreset('100.5', 100)).toBe(false);
  });
});

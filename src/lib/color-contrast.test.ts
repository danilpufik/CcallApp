import { contrastRatio } from './color-contrast';

describe('contrastRatio', () => {
  it('black vs white is exactly 21 (the maximum possible ratio)', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('identical colors give exactly 1', () => {
    expect(contrastRatio('#2F7D5B', '#2F7D5B')).toBeCloseTo(1, 5);
  });

  it('is symmetric regardless of argument order', () => {
    const a = contrastRatio('#18211C', '#F6F7F4');
    const b = contrastRatio('#F6F7F4', '#18211C');
    expect(a).toBeCloseTo(b, 10);
  });

  it('is case-insensitive to hex casing', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(contrastRatio('#FFFFFF', '#000000'), 5);
  });

  it('matches a known reference pair (white vs mid-gray #767676 is ~4.5, WCAG AA body-text threshold)', () => {
    expect(contrastRatio('#FFFFFF', '#767676')).toBeCloseTo(4.54, 1);
  });
});

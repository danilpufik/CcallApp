import { parseHapticsEnabled } from './haptics-preference';

describe('parseHapticsEnabled', () => {
  it('defaults to true for undefined (nothing stored yet)', () => {
    expect(parseHapticsEnabled(undefined)).toBe(true);
  });

  it('defaults to true for null', () => {
    expect(parseHapticsEnabled(null)).toBe(true);
  });

  it('is true for the boolean true', () => {
    expect(parseHapticsEnabled(true)).toBe(true);
  });

  it('is true for the string "true"', () => {
    expect(parseHapticsEnabled('true')).toBe(true);
  });

  it('is false for the boolean false', () => {
    expect(parseHapticsEnabled(false)).toBe(false);
  });

  it('is false for the string "false"', () => {
    expect(parseHapticsEnabled('false')).toBe(false);
  });

  it('defaults to true for garbage input', () => {
    expect(parseHapticsEnabled('garbage')).toBe(true);
    expect(parseHapticsEnabled(0)).toBe(true);
    expect(parseHapticsEnabled({})).toBe(true);
  });
});

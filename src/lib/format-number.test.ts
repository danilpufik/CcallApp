import { formatNumber } from './format-number';

describe('formatNumber', () => {
  it('adds thousands separators for English', () => {
    expect(formatNumber(1240, 'en')).toBe('1,240');
  });

  it('formats 0', () => {
    expect(formatNumber(0, 'en')).toBe('0');
  });

  it('formats a negative value', () => {
    expect(formatNumber(-1240, 'en')).toBe('-1,240');
  });

  it('falls back to String(value) for an invalid language tag instead of throwing', () => {
    expect(formatNumber(1240, '!!!not-a-locale!!!')).toBe('1240');
  });
});

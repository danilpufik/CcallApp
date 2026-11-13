import { formatCompactDecimal, formatDecimal, formatNumber, formatSignedDecimal } from './format-number';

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

describe('formatDecimal', () => {
  it('formats to 1 fraction digit by default', () => {
    expect(formatDecimal(1.6, 'en')).toBe('1.6');
  });

  it('pads a whole number with a trailing .0', () => {
    expect(formatDecimal(2, 'en')).toBe('2.0');
  });

  it('rounds to the requested number of fraction digits', () => {
    expect(formatDecimal(1.649, 'en')).toBe('1.6');
  });

  it('falls back to toFixed for an invalid language tag instead of throwing', () => {
    expect(formatDecimal(1.6, '!!!not-a-locale!!!')).toBe('1.6');
  });
});

describe('formatSignedDecimal', () => {
  it('prefixes a positive value with +', () => {
    expect(formatSignedDecimal(1.6, 'en')).toBe('+1.6');
  });

  it('prefixes a negative value with a true minus sign (U+2212), not a hyphen', () => {
    const result = formatSignedDecimal(-1.6, 'en');
    expect(result).toBe('−1.6');
    expect(result.charCodeAt(0)).toBe(0x2212);
  });

  it('shows no sign at all for zero', () => {
    expect(formatSignedDecimal(0, 'en')).toBe('0.0');
  });

  it('shows no sign for negative zero either', () => {
    expect(formatSignedDecimal(-0, 'en')).toBe('0.0');
  });

  it('falls back to a manually-signed toFixed for an invalid language tag', () => {
    expect(formatSignedDecimal(1.6, '!!!not-a-locale!!!')).toBe('+1.6');
    expect(formatSignedDecimal(-1.6, '!!!not-a-locale!!!')).toBe('−1.6');
    expect(formatSignedDecimal(0, '!!!not-a-locale!!!')).toBe('0.0');
  });
});

describe('formatCompactDecimal', () => {
  it('drops the fraction for whole numbers and localizes the separator', () => {
    expect(formatCompactDecimal(1, 'en')).toBe('1');
    expect(formatCompactDecimal(1.5, 'en')).toBe('1.5');
    expect(formatCompactDecimal(1.5, 'uk')).toBe('1,5');
    expect(formatCompactDecimal(0.5, 'en')).toBe('0.5');
  });
});

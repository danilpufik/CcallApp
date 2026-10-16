import { asString, parseNonNegativeDecimal1, parseNonNegativeInt, parseParamNumber, parseWeightKg } from './parsers';

describe('parseWeightKg', () => {
  it('accepts an integer', () => {
    expect(parseWeightKg('70')).toBe(70);
  });

  it('accepts exactly one decimal digit, with a dot', () => {
    expect(parseWeightKg('70.5')).toBe(70.5);
  });

  it('accepts a comma as the decimal separator', () => {
    expect(parseWeightKg('70,5')).toBe(70.5);
  });

  // KNOWN ISSUE (pre-existing, documented behavior, not changed by this refactor):
  // the regex /^\d+(\.\d)?$/ allows at most ONE digit after the separator, matching
  // the DB column's numeric(5,1). A value like "70.55" is therefore rejected outright
  // rather than rounded — this is intentional per prior review, not a bug.
  it('rejects more than one decimal digit', () => {
    expect(parseWeightKg('70.55')).toBeNull();
  });

  it('rejects a trailing dot with no digit after it', () => {
    expect(parseWeightKg('70.')).toBeNull();
  });

  it('rejects an empty string', () => {
    expect(parseWeightKg('')).toBeNull();
  });

  it('rejects a negative number', () => {
    expect(parseWeightKg('-5')).toBeNull();
  });

  it('rejects zero (must be strictly positive)', () => {
    expect(parseWeightKg('0')).toBeNull();
  });

  it('rejects scientific notation', () => {
    expect(parseWeightKg('1e3')).toBeNull();
  });

  it('rejects leading/trailing whitespace', () => {
    expect(parseWeightKg(' 70')).toBeNull();
    expect(parseWeightKg('70 ')).toBeNull();
  });
});

describe('parseNonNegativeInt', () => {
  it('accepts a plain non-negative integer', () => {
    expect(parseNonNegativeInt('0')).toBe(0);
    expect(parseNonNegativeInt('123')).toBe(123);
  });

  it('accepts leading zeros', () => {
    expect(parseNonNegativeInt('007')).toBe(7);
  });

  it('rejects an empty string', () => {
    expect(parseNonNegativeInt('')).toBeNull();
  });

  it('rejects a negative number', () => {
    expect(parseNonNegativeInt('-5')).toBeNull();
  });

  it('rejects a decimal', () => {
    expect(parseNonNegativeInt('1.5')).toBeNull();
  });

  it('rejects scientific notation', () => {
    expect(parseNonNegativeInt('1e3')).toBeNull();
  });

  it('rejects whitespace and non-digit characters', () => {
    expect(parseNonNegativeInt(' 5')).toBeNull();
    expect(parseNonNegativeInt('5 ')).toBeNull();
    expect(parseNonNegativeInt('abc')).toBeNull();
  });
});

describe('parseNonNegativeDecimal1', () => {
  it('accepts an integer', () => {
    expect(parseNonNegativeDecimal1('200')).toBe(200);
  });

  it('accepts zero (unlike parseWeightKg)', () => {
    expect(parseNonNegativeDecimal1('0')).toBe(0);
  });

  it('accepts exactly one decimal digit, with a dot', () => {
    expect(parseNonNegativeDecimal1('12.5')).toBe(12.5);
  });

  it('accepts a comma as the decimal separator', () => {
    expect(parseNonNegativeDecimal1('12,5')).toBe(12.5);
  });

  it('rejects more than one decimal digit', () => {
    expect(parseNonNegativeDecimal1('12.55')).toBeNull();
  });

  it('rejects a negative number', () => {
    expect(parseNonNegativeDecimal1('-5')).toBeNull();
  });

  it('rejects an empty string', () => {
    expect(parseNonNegativeDecimal1('')).toBeNull();
  });

  it('rejects non-numeric text', () => {
    expect(parseNonNegativeDecimal1('abc')).toBeNull();
  });
});

describe('asString', () => {
  it('returns the value unchanged when it is a string', () => {
    expect(asString('hello')).toBe('hello');
  });

  it('returns an empty string unchanged (it is still a string)', () => {
    expect(asString('')).toBe('');
  });

  it('returns undefined for a string array', () => {
    expect(asString(['a', 'b'])).toBeUndefined();
  });

  it('returns undefined for undefined', () => {
    expect(asString(undefined)).toBeUndefined();
  });
});

describe('parseParamNumber', () => {
  it('parses a plain integer', () => {
    expect(parseParamNumber('42')).toBe(42);
  });

  it('parses a decimal', () => {
    expect(parseParamNumber('42.5')).toBe(42.5);
  });

  it('returns null for a string array (asString returns undefined)', () => {
    expect(parseParamNumber(['42'])).toBeNull();
  });

  it('returns null for undefined', () => {
    expect(parseParamNumber(undefined)).toBeNull();
  });

  it('returns null for non-numeric text', () => {
    expect(parseParamNumber('abc')).toBeNull();
  });

  // Unlike parseWeightKg/parseNonNegativeInt, this uses the native Number()
  // constructor rather than a strict regex, so it also accepts negative numbers
  // and scientific notation. Documented here, not treated as a bug: the values
  // this parses come from our own OFF-derived route params, never user keystrokes.
  it('accepts a negative number (Number() parsing, not regex-restricted)', () => {
    expect(parseParamNumber('-5')).toBe(-5);
  });

  it('accepts scientific notation (Number() parsing, not regex-restricted)', () => {
    expect(parseParamNumber('1e3')).toBe(1000);
  });

  // Number('') === 0 and Number('  ') === 0, and 0 is finite — without an explicit
  // guard an empty query param (e.g. `?caloriesPer100g=`) would silently become 0
  // instead of "absent" (null), reintroducing the null-vs-zero bug the OFF
  // integration was designed to avoid. Fixed 2026-10-05 (was a KNOWN ISSUE).
  it('returns null for an empty or whitespace-only string (not 0)', () => {
    expect(parseParamNumber('')).toBeNull();
    expect(parseParamNumber('   ')).toBeNull();
  });

  it('still parses a real zero', () => {
    expect(parseParamNumber('0')).toBe(0);
  });
});

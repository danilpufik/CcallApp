import { formatMeasurementText, hasAnyMeasurement, parseMeasurement } from './body-measurement-form';

describe('parseMeasurement', () => {
  it('treats empty text as "not measured" (null), not an error', () => {
    expect(parseMeasurement('', 'metric')).toEqual({ ok: true, value: null });
    expect(parseMeasurement('   ', 'metric')).toEqual({ ok: true, value: null });
  });

  it('parses a plain metric value as-is (already cm)', () => {
    expect(parseMeasurement('80', 'metric')).toEqual({ ok: true, value: 80 });
  });

  it('accepts a comma decimal separator', () => {
    expect(parseMeasurement('80,5', 'metric')).toEqual({ ok: true, value: 80.5 });
  });

  it('converts an imperial value from inches to cm', () => {
    const result = parseMeasurement('31.5', 'imperial');
    expect(result.ok).toBe(true);
    expect(result.ok && result.value).toBeCloseTo(80.01, 10);
  });

  it('rejects non-numeric text', () => {
    expect(parseMeasurement('abc', 'metric')).toEqual({ ok: false });
  });

  it('rejects zero and negative values', () => {
    expect(parseMeasurement('0', 'metric')).toEqual({ ok: false });
    expect(parseMeasurement('-5', 'metric')).toEqual({ ok: false });
  });

  it('rejects a metric value at or above the 300cm ceiling', () => {
    expect(parseMeasurement('300', 'metric')).toEqual({ ok: false });
    expect(parseMeasurement('301', 'metric')).toEqual({ ok: false });
  });

  it('rejects an imperial value whose cm equivalent is at or above 300', () => {
    // 120 in * 2.54 = 304.8cm
    expect(parseMeasurement('120', 'imperial')).toEqual({ ok: false });
  });

  it('accepts a metric value just under the ceiling', () => {
    expect(parseMeasurement('299.9', 'metric')).toEqual({ ok: true, value: 299.9 });
  });
});

describe('formatMeasurementText', () => {
  it('formats a metric value to one decimal place', () => {
    expect(formatMeasurementText(80, 'metric')).toBe('80.0');
  });

  it('converts cm to inches for imperial display', () => {
    expect(formatMeasurementText(80.01, 'imperial')).toBe('31.5');
  });
});

describe('hasAnyMeasurement', () => {
  it('is false when all three are null', () => {
    expect(hasAnyMeasurement(null, null, null)).toBe(false);
  });

  it('is true when at least one is non-null', () => {
    expect(hasAnyMeasurement(80, null, null)).toBe(true);
    expect(hasAnyMeasurement(null, 95, null)).toBe(true);
    expect(hasAnyMeasurement(null, null, 90)).toBe(true);
  });
});

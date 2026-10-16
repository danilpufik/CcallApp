import { formatChartLabel } from './chart-label';

describe('formatChartLabel', () => {
  it('formats a day key as DD.MM', () => {
    expect(formatChartLabel('2026-10-16')).toBe('16.10');
  });

  it('formats a month key as MM.YYYY', () => {
    expect(formatChartLabel('2026-10')).toBe('10.2026');
  });

  it('returns unrecognised input unchanged', () => {
    expect(formatChartLabel('abc')).toBe('abc');
  });
});

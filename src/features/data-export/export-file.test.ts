import { dateRangeForPreset, exportFileName, filterByDateRange } from './export-file';

describe('exportFileName', () => {
  it('builds mera-<base>-<today>.<ext>', () => {
    expect(exportFileName('food-logs', '2026-03-05', 'csv')).toBe('mera-food-logs-2026-03-05.csv');
  });

  it('strips unsafe characters from base and ext', () => {
    expect(exportFileName('food logs!', '2026-03-05', 'c/sv')).toBe('mera-food-logs--2026-03-05.csv');
  });
});

describe('dateRangeForPreset', () => {
  it('returns unbounded [null, null] for "all"', () => {
    expect(dateRangeForPreset('all', '2026-03-05')).toEqual({ from: null, to: null });
  });

  it('covers 30 calendar days inclusive of today for "last30"', () => {
    expect(dateRangeForPreset('last30', '2026-03-05')).toEqual({ from: '2026-02-04', to: '2026-03-05' });
  });

  it('covers 90 calendar days inclusive of today for "last90"', () => {
    expect(dateRangeForPreset('last90', '2026-03-05')).toEqual({ from: '2025-12-06', to: '2026-03-05' });
  });

  it('covers 365 calendar days inclusive of today for "last365"', () => {
    expect(dateRangeForPreset('last365', '2026-03-05')).toEqual({ from: '2025-03-06', to: '2026-03-05' });
  });
});

describe('filterByDateRange', () => {
  const rows = [{ date: '2026-01-01' }, { date: '2026-02-01' }, { date: '2026-03-01' }];

  it('keeps everything when both bounds are null', () => {
    expect(filterByDateRange(rows, null, null)).toEqual(rows);
  });

  it('includes both boundary dates (inclusive)', () => {
    expect(filterByDateRange(rows, '2026-01-01', '2026-02-01')).toEqual([{ date: '2026-01-01' }, { date: '2026-02-01' }]);
  });

  it('excludes rows outside the range', () => {
    expect(filterByDateRange(rows, '2026-01-15', '2026-02-15')).toEqual([{ date: '2026-02-01' }]);
  });

  it('supports an unbounded lower end', () => {
    expect(filterByDateRange(rows, null, '2026-02-01')).toEqual([{ date: '2026-01-01' }, { date: '2026-02-01' }]);
  });

  it('supports an unbounded upper end', () => {
    expect(filterByDateRange(rows, '2026-02-01', null)).toEqual([{ date: '2026-02-01' }, { date: '2026-03-01' }]);
  });

  it('returns an empty array when nothing matches', () => {
    expect(filterByDateRange(rows, '2027-01-01', null)).toEqual([]);
  });
});

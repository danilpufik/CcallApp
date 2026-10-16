import { bucketSeries } from './bucket-series';

describe('bucketSeries', () => {
  it('returns an empty array for no points', () => {
    expect(bucketSeries([], 90)).toEqual([]);
  });

  it.each([7, 30])('passes through one bucket per day for period %i', (periodDays) => {
    const points = [
      { date: '2026-03-01', value: 100 },
      { date: '2026-03-03', value: 200 },
    ];
    expect(bucketSeries(points, periodDays)).toEqual([
      { key: '2026-03-01', value: 100 },
      { key: '2026-03-03', value: 200 },
    ]);
  });

  it('sorts unordered input before bucketing', () => {
    const points = [
      { date: '2026-03-03', value: 200 },
      { date: '2026-03-01', value: 100 },
    ];
    expect(bucketSeries(points, 7)).toEqual([
      { key: '2026-03-01', value: 100 },
      { key: '2026-03-03', value: 200 },
    ]);
  });

  describe('period 90 (weekly buckets)', () => {
    it('buckets by the Monday-start week and averages only days with data', () => {
      // 2026-03-02 is a Monday; 2026-03-03 is a Tuesday (same week).
      const points = [
        { date: '2026-03-02', value: 100 },
        { date: '2026-03-03', value: 200 },
      ];
      expect(bucketSeries(points, 90)).toEqual([{ key: '2026-03-02', value: 150 }]);
    });

    it('does NOT count missing days as zero when averaging a week', () => {
      // Only 1 day of data in the week -> average is that day's value, not value/7.
      const points = [{ date: '2026-03-02', value: 140 }];
      expect(bucketSeries(points, 90)).toEqual([{ key: '2026-03-02', value: 140 }]);
    });

    it('splits a week correctly across a month boundary', () => {
      // 2026-03-30 is a Monday; week runs through 2026-04-05.
      const points = [
        { date: '2026-03-30', value: 100 },
        { date: '2026-04-02', value: 300 },
      ];
      expect(bucketSeries(points, 90)).toEqual([{ key: '2026-03-30', value: 200 }]);
    });

    it('puts a Sunday in the week that started the previous Monday', () => {
      // 2026-03-01 is a Sunday; the week it belongs to starts 2026-02-23 (Monday).
      const points = [{ date: '2026-03-01', value: 50 }];
      expect(bucketSeries(points, 90)).toEqual([{ key: '2026-02-23', value: 50 }]);
    });
  });

  describe('period 365 (monthly buckets)', () => {
    it('buckets by calendar month', () => {
      const points = [
        { date: '2026-03-05', value: 100 },
        { date: '2026-03-20', value: 300 },
        { date: '2026-04-01', value: 50 },
      ];
      expect(bucketSeries(points, 365)).toEqual([
        { key: '2026-03', value: 200 },
        { key: '2026-04', value: 50 },
      ]);
    });

    it('crosses a year boundary correctly', () => {
      const points = [
        { date: '2025-12-30', value: 100 },
        { date: '2026-01-05', value: 300 },
      ];
      expect(bucketSeries(points, 365)).toEqual([
        { key: '2025-12', value: 100 },
        { key: '2026-01', value: 300 },
      ]);
    });
  });
});

import { computeMonthStats } from './month-stats';

describe('computeMonthStats', () => {
  it('returns zero days and a null average for an empty input', () => {
    expect(computeMonthStats([])).toEqual({ daysWithRecords: 0, averageCalories: null });
  });

  it('counts days and averages only over the entries given (days without records are never passed in)', () => {
    const result = computeMonthStats([{ calories: 2000 }, { calories: 1800 }, { calories: 2200 }]);
    expect(result.daysWithRecords).toBe(3);
    expect(result.averageCalories).toBeCloseTo(2000);
  });

  it('handles a single entry', () => {
    expect(computeMonthStats([{ calories: 1500 }])).toEqual({ daysWithRecords: 1, averageCalories: 1500 });
  });
});

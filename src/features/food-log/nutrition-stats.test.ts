import { averageCalories, averageMacro, bucketMacroTrend, daysOnTargetCount } from './nutrition-stats';

function total(overrides: {
  date?: string;
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  entries?: number;
} = {}) {
  return {
    date: overrides.date ?? '2026-01-01',
    calories: overrides.calories ?? 2000,
    protein_g: overrides.protein_g ?? 100,
    carbs_g: overrides.carbs_g ?? 200,
    fat_g: overrides.fat_g ?? 70,
    entries: overrides.entries ?? 1,
  };
}

describe('averageCalories', () => {
  it('returns 0 for an empty list', () => {
    expect(averageCalories([])).toBe(0);
  });

  it('averages calories across days', () => {
    expect(averageCalories([total({ calories: 1800 }), total({ calories: 2200 })])).toBe(2000);
  });
});

describe('averageMacro', () => {
  it('averages a given macro field', () => {
    expect(averageMacro([total({ protein_g: 80 }), total({ protein_g: 120 })], 'protein_g')).toBe(100);
  });
});

describe('bucketMacroTrend', () => {
  it('zips the three per-macro buckets back together by key, daily (period <= 30)', () => {
    const totals = [
      total({ date: '2026-03-01', protein_g: 100, carbs_g: 200, fat_g: 70 }),
      total({ date: '2026-03-02', protein_g: 110, carbs_g: 210, fat_g: 75 }),
    ];
    expect(bucketMacroTrend(totals, 30)).toEqual([
      { key: '2026-03-01', protein: 100, carbs: 200, fat: 70 },
      { key: '2026-03-02', protein: 110, carbs: 210, fat: 75 },
    ]);
  });

  it('averages each macro independently within the same weekly bucket', () => {
    const totals = [
      total({ date: '2026-03-02', protein_g: 100, carbs_g: 200, fat_g: 60 }), // Monday
      total({ date: '2026-03-03', protein_g: 120, carbs_g: 220, fat_g: 80 }), // same week
    ];
    expect(bucketMacroTrend(totals, 90)).toEqual([{ key: '2026-03-02', protein: 110, carbs: 210, fat: 70 }]);
  });

  it('returns an empty array for no totals', () => {
    expect(bucketMacroTrend([], 30)).toEqual([]);
  });
});

describe('daysOnTargetCount', () => {
  const target = 2000;

  it('returns 0 when target is 0 or negative', () => {
    expect(daysOnTargetCount([total({ calories: 2000 })], 0)).toBe(0);
    expect(daysOnTargetCount([total({ calories: 2000 })], -100)).toBe(0);
  });

  it('counts a day exactly at the lower boundary (90%) as on target', () => {
    expect(daysOnTargetCount([total({ calories: 1800 })], target)).toBe(1);
  });

  it('counts a day exactly at the upper boundary (110%) as on target', () => {
    expect(daysOnTargetCount([total({ calories: 2200 })], target)).toBe(1);
  });

  it('excludes a day just below the lower boundary', () => {
    expect(daysOnTargetCount([total({ calories: 1799 })], target)).toBe(0);
  });

  it('excludes a day just above the upper boundary', () => {
    expect(daysOnTargetCount([total({ calories: 2201 })], target)).toBe(0);
  });

  it('counts only the days within range across a mixed list', () => {
    const totals = [total({ calories: 1800 }), total({ calories: 1000 }), total({ calories: 2000 }), total({ calories: 3000 })];
    expect(daysOnTargetCount(totals, target)).toBe(2);
  });
});

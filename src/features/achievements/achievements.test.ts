import { evaluateAchievements, type AchievementStats } from './achievements';

const EMPTY_STATS: AchievementStats = {
  longestStreak: 0,
  counts: {
    foodLogs: 0,
    weightLogs: 0,
    waterLogs: 0,
    workoutLogs: 0,
    bodyMeasurements: 0,
    savedFoods: 0,
    recipes: 0,
    mealTemplates: 0,
    mealPlanEntries: 0,
  },
};

function find(results: ReturnType<typeof evaluateAchievements>, id: string) {
  const found = results.find((item) => item.id === id);
  if (!found) {
    throw new Error(`missing achievement ${id}`);
  }
  return found;
}

describe('evaluateAchievements', () => {
  it('nothing is unlocked with all-zero stats', () => {
    const results = evaluateAchievements(EMPTY_STATS);
    expect(results.every((item) => !item.unlocked)).toBe(true);
    expect(results.every((item) => item.progress === 0)).toBe(true);
  });

  it('unlocks streak thresholds at the exact longestStreak boundary', () => {
    const results = evaluateAchievements({ ...EMPTY_STATS, longestStreak: 7 });
    expect(find(results, 'streak_3').unlocked).toBe(true);
    expect(find(results, 'streak_7').unlocked).toBe(true);
    expect(find(results, 'streak_14').unlocked).toBe(false);
    expect(find(results, 'streak_30').unlocked).toBe(false);
  });

  it('progress never exceeds target even with a much larger stat', () => {
    const results = evaluateAchievements({ ...EMPTY_STATS, longestStreak: 500 });
    expect(find(results, 'streak_3').progress).toBe(3);
    expect(find(results, 'streak_100').progress).toBe(100);
    expect(find(results, 'streak_100').unlocked).toBe(true);
  });

  it('unlocks the "first X" achievements independently from counts', () => {
    const results = evaluateAchievements({
      ...EMPTY_STATS,
      counts: { ...EMPTY_STATS.counts, foodLogs: 1, weightLogs: 5, waterLogs: 0, recipes: 2 },
    });
    expect(find(results, 'first_log').unlocked).toBe(true);
    expect(find(results, 'first_weight').unlocked).toBe(true);
    expect(find(results, 'first_water').unlocked).toBe(false);
    expect(find(results, 'first_recipe').unlocked).toBe(true);
    expect(find(results, 'first_workout').unlocked).toBe(false);
    expect(find(results, 'first_template').unlocked).toBe(false);
    expect(find(results, 'first_saved_food').unlocked).toBe(false);
  });

  it('is a pure function — same input gives the same output', () => {
    const stats = { ...EMPTY_STATS, longestStreak: 14, counts: { ...EMPTY_STATS.counts, foodLogs: 3 } };
    expect(evaluateAchievements(stats)).toEqual(evaluateAchievements(stats));
  });

  it('does not mutate its input', () => {
    const stats = { ...EMPTY_STATS, longestStreak: 10 };
    const copy = JSON.parse(JSON.stringify(stats));
    evaluateAchievements(stats);
    expect(stats).toEqual(copy);
  });
});

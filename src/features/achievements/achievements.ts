import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

// No achievement here is tied to weight, calorie amount, or "perfect" days —
// only to the habit of using the app (see D25's "Філософія"). Streak
// thresholds reward `longestStreak` (ever reached), not the live streak, so
// unlocking one is permanent and never regresses.
export interface AchievementDefinition {
  id: string;
  titleKey: string;
  descriptionKey: string;
  icon: { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };
  target: number;
}

export type AchievementCountKey =
  | 'foodLogs'
  | 'weightLogs'
  | 'waterLogs'
  | 'workoutLogs'
  | 'bodyMeasurements'
  | 'savedFoods'
  | 'recipes'
  | 'mealTemplates'
  | 'mealPlanEntries';

export interface AchievementStats {
  longestStreak: number;
  counts: Record<AchievementCountKey, number>;
}

export interface AchievementProgress {
  id: string;
  unlocked: boolean;
  progress: number;
  target: number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_log',
    titleKey: 'achievements.firstLog.title',
    descriptionKey: 'achievements.firstLog.description',
    icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
    target: 1,
  },
  {
    id: 'streak_3',
    titleKey: 'achievements.streak3.title',
    descriptionKey: 'achievements.streak3.description',
    icon: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
    target: 3,
  },
  {
    id: 'streak_7',
    titleKey: 'achievements.streak7.title',
    descriptionKey: 'achievements.streak7.description',
    icon: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
    target: 7,
  },
  {
    id: 'streak_14',
    titleKey: 'achievements.streak14.title',
    descriptionKey: 'achievements.streak14.description',
    icon: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
    target: 14,
  },
  {
    id: 'streak_30',
    titleKey: 'achievements.streak30.title',
    descriptionKey: 'achievements.streak30.description',
    icon: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
    target: 30,
  },
  {
    id: 'streak_100',
    titleKey: 'achievements.streak100.title',
    descriptionKey: 'achievements.streak100.description',
    icon: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
    target: 100,
  },
  {
    id: 'first_weight',
    titleKey: 'achievements.firstWeight.title',
    descriptionKey: 'achievements.firstWeight.description',
    icon: { ios: 'scalemass', android: 'monitor_weight', web: 'monitor_weight' },
    target: 1,
  },
  {
    id: 'first_water',
    titleKey: 'achievements.firstWater.title',
    descriptionKey: 'achievements.firstWater.description',
    icon: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
    target: 1,
  },
  {
    id: 'first_workout',
    titleKey: 'achievements.firstWorkout.title',
    descriptionKey: 'achievements.firstWorkout.description',
    icon: { ios: 'figure.run', android: 'directions_run', web: 'directions_run' },
    target: 1,
  },
  {
    id: 'first_recipe',
    titleKey: 'achievements.firstRecipe.title',
    descriptionKey: 'achievements.firstRecipe.description',
    icon: { ios: 'book.closed', android: 'menu_book', web: 'menu_book' },
    target: 1,
  },
  {
    id: 'first_template',
    titleKey: 'achievements.firstTemplate.title',
    descriptionKey: 'achievements.firstTemplate.description',
    icon: { ios: 'square.stack', android: 'content_copy', web: 'content_copy' },
    target: 1,
  },
  {
    id: 'first_saved_food',
    titleKey: 'achievements.firstSavedFood.title',
    descriptionKey: 'achievements.firstSavedFood.description',
    icon: { ios: 'star.fill', android: 'star', web: 'star' },
    target: 1,
  },
];

const STREAK_ACHIEVEMENT_IDS = new Set(['streak_3', 'streak_7', 'streak_14', 'streak_30', 'streak_100']);

/** Streak achievements show their target number on the medal instead of an
 * icon (so 3/7/14/30/100 stay visually distinct) and get a streak-specific
 * footer ("Streak N · best M") — everything else is a plain one-off. */
export function isStreakAchievement(id: string): boolean {
  return STREAK_ACHIEVEMENT_IDS.has(id);
}

function progressFor(achievement: AchievementDefinition, stats: AchievementStats): number {
  if (STREAK_ACHIEVEMENT_IDS.has(achievement.id)) {
    return stats.longestStreak;
  }
  switch (achievement.id) {
    case 'first_log':
      return stats.counts.foodLogs;
    case 'first_weight':
      return stats.counts.weightLogs;
    case 'first_water':
      return stats.counts.waterLogs;
    case 'first_workout':
      return stats.counts.workoutLogs;
    case 'first_recipe':
      return stats.counts.recipes;
    case 'first_template':
      return stats.counts.mealTemplates;
    case 'first_saved_food':
      return stats.counts.savedFoods;
    default:
      return 0;
  }
}

export function evaluateAchievements(stats: AchievementStats): AchievementProgress[] {
  return ACHIEVEMENTS.map((achievement) => {
    const raw = Math.max(0, progressFor(achievement, stats));
    const progress = Math.min(raw, achievement.target);
    return { id: achievement.id, unlocked: raw >= achievement.target, progress, target: achievement.target };
  });
}

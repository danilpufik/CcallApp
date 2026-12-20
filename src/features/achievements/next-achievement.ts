import type { AchievementProgress } from './achievements';

/** Picks the "closest to unlocking" achievement — the one with the highest
 * progress/target ratio among the still-locked ones. On a tie, the earlier
 * item in `progressList` wins (this list is always built by mapping over
 * `ACHIEVEMENTS` in its fixed order, so "earlier" means "earlier in
 * `ACHIEVEMENTS`"). `null` when everything is already unlocked (or the list
 * is empty). */
export function pickNextAchievement(progressList: AchievementProgress[]): AchievementProgress | null {
  const locked = progressList.filter((item) => !item.unlocked);
  if (locked.length === 0) {
    return null;
  }
  return locked.reduce((best, item) => (item.progress / item.target > best.progress / best.target ? item : best));
}

import { pickNextAchievement } from './next-achievement';

function progress(id: string, unlocked: boolean, value: number, target: number) {
  return { id, unlocked, progress: value, target };
}

describe('pickNextAchievement', () => {
  it('returns null for an empty list', () => {
    expect(pickNextAchievement([])).toBeNull();
  });

  it('returns null when everything is unlocked', () => {
    const list = [progress('first_log', true, 1, 1), progress('streak_3', true, 3, 3)];
    expect(pickNextAchievement(list)).toBeNull();
  });

  it('picks the locked achievement with the highest progress/target ratio', () => {
    const list = [
      progress('first_log', true, 1, 1),
      progress('streak_3', false, 1, 3), // 0.33
      progress('streak_7', false, 5, 7), // 0.71
      progress('first_weight', false, 0, 1), // 0
    ];
    expect(pickNextAchievement(list)?.id).toBe('streak_7');
  });

  it('breaks a tie by earlier position in the list', () => {
    const list = [
      progress('streak_3', false, 1, 3), // 0.33
      progress('streak_7', false, 1, 3), // same ratio, later
    ];
    expect(pickNextAchievement(list)?.id).toBe('streak_3');
  });

  it('ignores unlocked achievements even if they would otherwise "win"', () => {
    const list = [progress('streak_3', true, 3, 3), progress('streak_7', false, 1, 7)];
    expect(pickNextAchievement(list)?.id).toBe('streak_7');
  });
});

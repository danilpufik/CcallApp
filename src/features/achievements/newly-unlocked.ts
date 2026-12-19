/** Which unlocked achievements the user hasn't been shown a "pop" for yet
 * — the achievements screen flashes exactly these on its next render, then
 * marks all of `unlockedIds` as seen so the same unlock never flashes twice. */
export function computeNewlyUnlocked(unlockedIds: readonly string[], seenIds: readonly string[]): string[] {
  const seenSet = new Set(seenIds);
  return unlockedIds.filter((id) => !seenSet.has(id));
}

/** A day card starts collapsed only when it has nothing planned yet AND
 * isn't today — today's (empty or not) card always starts expanded, since
 * it's the day the user is most likely here to act on. */
export function isDayCollapsedByDefault(entryCount: number, isToday: boolean): boolean {
  return entryCount === 0 && !isToday;
}

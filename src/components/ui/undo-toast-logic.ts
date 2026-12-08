export type UndoToastRequest = {
  message: string;
  onUndo: () => void;
};

/**
 * Pure decision for what a toast interaction resolves to — kept separate
 * from the component so "letting it time out never restores the record"
 * is unit-testable without a timer or any React state. Only `'undo'` with
 * an open toast yields a callback to run; a timeout always yields `null`
 * (the record stays exactly as deleted).
 */
export function resolveUndoToastAction(current: UndoToastRequest | null, action: 'timeout' | 'undo'): (() => void) | null {
  if (action !== 'undo' || current === null) {
    return null;
  }
  return current.onUndo;
}

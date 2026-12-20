import { useState } from 'react';

import { resolveFieldErrorVisibility } from '@/lib/field-error-visibility';

/**
 * Shared field-validation visibility (`AuthField`, `NumberField`, and any
 * other text field): while the field is focused, its error text, danger
 * border and `useShakeOnError` shake/haptic all stay frozen at whatever
 * they were when focus started — validation re-running on every keystroke
 * can't flash them mid-typing. The error (re-)syncs to the live value on
 * blur. `commit()` lets a caller force that sync immediately (e.g. a
 * submit attempt) without waiting for the field to actually blur first.
 *
 * Updates `visibleError` during render (not in an Effect) when `error` or
 * `isFocused` changed since the last render — the React-docs "adjusting
 * state when a prop changes" pattern, same one `settings-plan.tsx` uses
 * for its one-time profile sync. */
export function useFieldErrorVisibility(error: string | undefined, isFocused: boolean) {
  const [visibleError, setVisibleError] = useState<string | undefined>(() =>
    resolveFieldErrorVisibility(undefined, error, isFocused)
  );
  const [prevError, setPrevError] = useState(error);
  const [prevIsFocused, setPrevIsFocused] = useState(isFocused);

  if (error !== prevError || isFocused !== prevIsFocused) {
    setPrevError(error);
    setPrevIsFocused(isFocused);
    setVisibleError((previous) => resolveFieldErrorVisibility(previous, error, isFocused));
  }

  const commit = () => setVisibleError(error);

  return { visibleError, commit };
}

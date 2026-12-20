/**
 * A field's `error` prop is typically recomputed from live input on every
 * keystroke (e.g. age "2" invalid, "28" valid), so showing it as-is would
 * flash the danger state mid-typing. This freezes the previously-shown
 * error while the field is focused, and only re-syncs to the current
 * error on blur (or whenever the caller isn't focused at all). */
export function resolveFieldErrorVisibility(
  previousVisibleError: string | undefined,
  currentError: string | undefined,
  isFocused: boolean
): string | undefined {
  return isFocused ? previousVisibleError : currentError;
}

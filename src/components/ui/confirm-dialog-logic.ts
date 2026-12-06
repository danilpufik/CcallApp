export type ConfirmDialogRequest = {
  title: string;
  message?: string;
  confirmLabel: string;
  onConfirm: () => void;
};

/**
 * Pure decision for what a tap on the dialog resolves to — kept separate
 * from the component so "cancel never triggers the destructive callback"
 * is unit-testable without rendering anything. Both actions always close
 * the dialog (the caller is responsible for clearing the request state);
 * only `'confirm'` with an open request yields a callback to run.
 */
export function resolveConfirmDialogAction(current: ConfirmDialogRequest | null, action: 'cancel' | 'confirm'): (() => void) | null {
  if (action !== 'confirm' || current === null) {
    return null;
  }
  return current.onConfirm;
}

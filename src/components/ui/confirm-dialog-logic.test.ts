import { resolveConfirmDialogAction, type ConfirmDialogRequest } from './confirm-dialog-logic';

function makeRequest(onConfirm: () => void): ConfirmDialogRequest {
  return { title: 'Delete "Apple"?', confirmLabel: 'Delete', onConfirm };
}

describe('resolveConfirmDialogAction', () => {
  it('cancel never resolves to the destructive callback', () => {
    const onConfirm = jest.fn();
    expect(resolveConfirmDialogAction(makeRequest(onConfirm), 'cancel')).toBeNull();
  });

  it('confirm resolves to exactly the request\'s onConfirm callback', () => {
    const onConfirm = jest.fn();
    const request = makeRequest(onConfirm);
    const resolved = resolveConfirmDialogAction(request, 'confirm');
    expect(resolved).toBe(onConfirm);
    resolved?.();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('confirm with no open request resolves to null (nothing to run)', () => {
    expect(resolveConfirmDialogAction(null, 'confirm')).toBeNull();
  });
});

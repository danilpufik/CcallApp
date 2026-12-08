import { resolveUndoToastAction, type UndoToastRequest } from './undo-toast-logic';

function makeRequest(onUndo: () => void): UndoToastRequest {
  return { message: 'Deleted', onUndo };
}

describe('resolveUndoToastAction', () => {
  it('a timeout (no tap) never resolves to the restore callback — the record stays deleted', () => {
    const onUndo = jest.fn();
    expect(resolveUndoToastAction(makeRequest(onUndo), 'timeout')).toBeNull();
  });

  it('undo resolves to exactly the request\'s onUndo callback', () => {
    const onUndo = jest.fn();
    const request = makeRequest(onUndo);
    const resolved = resolveUndoToastAction(request, 'undo');
    expect(resolved).toBe(onUndo);
    resolved?.();
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('undo with no open toast resolves to null (nothing to restore)', () => {
    expect(resolveUndoToastAction(null, 'undo')).toBeNull();
  });
});

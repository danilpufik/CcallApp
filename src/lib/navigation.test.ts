import { goBackOr } from './navigation';

function makeRouter(canGoBack: boolean) {
  return {
    canGoBack: jest.fn(() => canGoBack),
    back: jest.fn(),
    replace: jest.fn(),
  } as unknown as Parameters<typeof goBackOr>[0];
}

describe('goBackOr', () => {
  it('goes back when there is history to go back to', () => {
    const router = makeRouter(true);
    goBackOr(router);
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('replaces with the fallback when there is no history (e.g. a reloaded web page)', () => {
    const router = makeRouter(false);
    goBackOr(router, '/settings');
    expect(router.replace).toHaveBeenCalledWith('/settings');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('defaults the fallback to the signed-in root', () => {
    const router = makeRouter(false);
    goBackOr(router);
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});

import { isOnlineFromNetInfo } from './network-status';

describe('isOnlineFromNetInfo', () => {
  it('is online when both isConnected and isInternetReachable are true', () => {
    expect(isOnlineFromNetInfo({ isConnected: true, isInternetReachable: true })).toBe(true);
  });

  it('is offline when isConnected is false, regardless of isInternetReachable', () => {
    expect(isOnlineFromNetInfo({ isConnected: false, isInternetReachable: true })).toBe(false);
    expect(isOnlineFromNetInfo({ isConnected: false, isInternetReachable: null })).toBe(false);
  });

  it('is offline when isInternetReachable is explicitly false', () => {
    expect(isOnlineFromNetInfo({ isConnected: true, isInternetReachable: false })).toBe(false);
  });

  it('treats a null isInternetReachable as online (not yet known, e.g. at startup)', () => {
    expect(isOnlineFromNetInfo({ isConnected: true, isInternetReachable: null })).toBe(true);
  });

  it('treats a null isConnected as online (not yet known)', () => {
    expect(isOnlineFromNetInfo({ isConnected: null, isInternetReachable: true })).toBe(true);
  });
});

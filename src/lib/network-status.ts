// Pure logic only — no native imports (e.g. @react-native-community/netinfo) —
// so this can be unit tested without mocking a native module. See network.ts
// for the NetInfo/onlineManager wiring that uses this.
export interface NetInfoLikeState {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}

export function isOnlineFromNetInfo(state: NetInfoLikeState): boolean {
  // `isInternetReachable` (and, defensively, `isConnected`) start out as
  // `null` before NetInfo has taken its first reading — treat unknown as
  // online rather than flashing an offline banner on every cold start.
  return state.isConnected !== false && state.isInternetReachable !== false;
}

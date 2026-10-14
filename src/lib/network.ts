import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { isOnlineFromNetInfo } from './network-status';

export { isOnlineFromNetInfo };

let initialized = false;

// Call once at app startup (see src/app/_layout.tsx). Deliberately NOT a
// module-level side effect: @react-native-community/netinfo has no `window`
// to attach to during the Node-based static web prerender
// (`expo export --platform web`), and an effect never runs during that
// render pass, so deferring the subscription there keeps the export safe.
export function initNetworkMonitoring(): void {
  if (initialized) {
    return;
  }
  initialized = true;
  onlineManager.setEventListener((setOnline) => {
    return NetInfo.addEventListener((state) => {
      setOnline(isOnlineFromNetInfo(state));
    });
  });
}

function subscribe(callback: () => void): () => void {
  return onlineManager.subscribe(() => callback());
}

function getSnapshot(): boolean {
  return onlineManager.isOnline();
}

// Server/static snapshot: assume online so a prerendered page never shows
// the offline banner by default.
function getServerSnapshot(): boolean {
  return true;
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const noopSubscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  // `getServerSnapshot` (the third arg) reports not-hydrated during the
  // server/static render; React then re-invokes `getSnapshot` once the
  // component mounts on the client, flipping this to true without the
  // cascading-render pattern of setState-in-effect.
  const hasHydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}

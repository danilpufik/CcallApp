import { useIsMutating } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useIsOnline } from '@/lib/network';

// Rendered as a normal (non-absolute) sibling above the root <Stack>, so it
// takes real layout space and pushes the Stack's content down by its own
// height — this is what keeps it from ever covering a modal screen's native
// header or the bottom tab bar, both of which live inside the Stack. The one
// tradeoff: each screen's own SafeAreaView still pads for the full top inset
// again below this banner, so there is a little extra (harmless) gap at the
// top of every screen while the banner is visible.
export function OfflineBanner() {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  // Every mutation in this app is a queued one (food log / weight / profile
  // — see */.*-mutations.ts), so an unfiltered count is fine here: it also
  // covers the brief post-reconnect window where queued changes are still
  // sending even though `isOnline` has already flipped back to true.
  const pendingCount = useIsMutating();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <SafeAreaView edges={['top']}>
      <ThemedView type="backgroundSelected" style={styles.banner} role="alert" accessibilityRole="alert">
        {!isOnline ? (
          <ThemedText type="small" style={styles.text}>
            {t('offline.bannerMessage')}
          </ThemedText>
        ) : null}
        {pendingCount > 0 ? (
          <ThemedText type="small" style={styles.text}>
            {t('offline.pendingSync', { count: pendingCount })}
          </ThemedText>
        ) : null}
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  banner: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    gap: Spacing.half,
  },
  text: {
    textAlign: 'center',
  },
});

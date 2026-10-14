import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { dismissSyncNotice, useSyncNotices } from '@/features/sync/sync-notices';

// Placed directly under OfflineBanner in the root layout. One row per
// unresolved "the server rejected your change" notice (see query-client.ts's
// MutationCache onError) — the user dismisses each individually.
export function SyncNoticeBanner() {
  const { t } = useTranslation();
  const notices = useSyncNotices();

  if (notices.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      {notices.map((notice) => (
        <ThemedView key={notice.id} type="backgroundSelected" style={styles.row} role="alert" accessibilityRole="alert">
          <ThemedText type="small" style={styles.text}>
            {t(notice.i18nKey)}
          </ThemedText>
          <Pressable onPress={() => dismissSyncNotice(notice.id)} hitSlop={8}>
            <ThemedText type="smallBold">{t('sync.dismiss')}</ThemedText>
          </Pressable>
        </ThemedView>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.half,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  text: {
    flex: 1,
  },
});

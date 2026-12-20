import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { SegmentedControl } from '@/components/form/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { FormScreen, ListRow, ScreenHeader, Toggle } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import type { CalorieLimitShare } from '@/features/workouts/activity-settings';
import { setActivitySettings, useActivitySettings } from '@/features/workouts/activity-settings-store';
import { goBackOr } from '@/lib/navigation';

/** The "count burned calories toward today's limit" toggle + its share
 * split — moved as-is from the old single-screen `settings.tsx`, now its
 * own push screen reached from the "Активність" row in "ЗАСТОСУНОК" on the
 * main Settings screen (not on the D10 mockup itself). */
export default function SettingsActivityScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const activitySettings = useActivitySettings();

  const ACTIVITY_SHARE_OPTIONS: { value: '0.5' | '1'; label: string }[] = [
    { value: '0.5', label: t('workouts.share50') },
    { value: '1', label: t('workouts.share100') },
  ];

  return (
    <FormScreen header={<ScreenHeader title={t('workouts.title')} onBack={() => goBackOr(router)} />}>
      <View style={styles.cardGap}>
        <ListRow
          title={t('workouts.addBurnedToLimitLabel')}
          onPress={() => setActivitySettings({ ...activitySettings, addBurnedToLimit: !activitySettings.addBurnedToLimit })}
          action={
            <Toggle
              value={activitySettings.addBurnedToLimit}
              accessibilityLabel={t('workouts.addBurnedToLimitLabel')}
              onValueChange={(value) => setActivitySettings({ ...activitySettings, addBurnedToLimit: value })}
            />
          }
        />
        {activitySettings.addBurnedToLimit ? (
          <Animated.View
            entering={FadeIn.duration(Duration.base).reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.duration(Duration.base).reduceMotion(ReduceMotion.System)}
            style={styles.field}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('workouts.shareLabel')}
            </ThemedText>
            <SegmentedControl
              options={ACTIVITY_SHARE_OPTIONS}
              value={String(activitySettings.limitShare) as '0.5' | '1'}
              onChange={(value) => setActivitySettings({ ...activitySettings, limitShare: (value === '1' ? 1 : 0.5) as CalorieLimitShare })}
            />
          </Animated.View>
        ) : null}
        <ThemedText type="caption" themeColor="textSecondary">
          {t('workouts.addBurnedHint')}
        </ThemedText>
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  cardGap: {
    gap: Spacing.three,
  },
  field: {
    gap: Spacing.two,
  },
});

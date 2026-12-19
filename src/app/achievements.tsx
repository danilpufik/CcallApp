import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Card, CenteredColumn, ListRow, SectionHeader, Skeleton } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { ACHIEVEMENTS, type AchievementProgress } from '@/features/achievements/achievements';
import { useAchievementStats } from '@/features/achievements/use-achievement-stats';
import { useStreak } from '@/features/streak/use-streak';
import { useTheme } from '@/hooks/use-theme';
import { useIsOnline } from '@/lib/network';

function AchievementIcon({ achievement, unlocked }: { achievement: (typeof ACHIEVEMENTS)[number]; unlocked: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconWrap, { backgroundColor: unlocked ? theme.primarySoft : theme.border }]}>
      {/* `achievements.ts` is a pure module (no expo-symbols import, see its
          own top comment) and keeps `icon` as plain strings — this is the
          one place that hands them to `SymbolView`, which wants its own
          narrower per-platform symbol-name types. */}
      <SymbolView name={achievement.icon as ComponentProps<typeof SymbolView>['name']} size={20} tintColor={unlocked ? theme.primary : theme.textSecondary} />
    </View>
  );
}

function UnlockedMark() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={20} tintColor={theme.primary} />;
}

export default function AchievementsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const isOnline = useIsOnline();
  const streak = useStreak();
  const { achievements, stats, isLoading, isPausedWithoutData } = useAchievementStats(true);

  const progressById = new Map<string, AchievementProgress>(achievements.map((item) => [item.id, item]));
  const graceStatus = streak.graceUsedOn ? t('achievements.graceStatusUsed', { date: streak.graceUsedOn }) : t('achievements.graceStatusAvailable');

  return (
    <SafeAreaView style={styles.safeArea}>
      <CenteredColumn>
        <ScrollView contentContainerStyle={styles.content}>
          {isLoading ? (
            <>
              <Skeleton height={96} />
              <Skeleton height={64} />
              <Skeleton height={64} />
              <Skeleton height={64} />
            </>
          ) : isPausedWithoutData && !isOnline ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
              {t('offline.noCachedData')}
            </ThemedText>
          ) : (
            <>
              <Card padded="large" style={styles.streakCard}>
                <View style={styles.streakRow}>
                  <View style={styles.streakCol}>
                    <ThemedText type="caption" themeColor="textSecondary">
                      {t('achievements.currentStreakLabel')}
                    </ThemedText>
                    <ThemedText type="title">{t('streak.daysCount', { count: streak.current })}</ThemedText>
                  </View>
                  <View style={[styles.streakDivider, { backgroundColor: theme.border }]} />
                  <View style={styles.streakCol}>
                    <ThemedText type="caption" themeColor="textSecondary">
                      {t('achievements.longestStreakLabel')}
                    </ThemedText>
                    <ThemedText type="title">{t('streak.daysCount', { count: stats.longestStreak })}</ThemedText>
                  </View>
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('achievements.graceExplanation', { status: graceStatus })}
                </ThemedText>
              </Card>

              <SectionHeader title={t('achievements.listTitle')} />
              <Card padded={false}>
                {ACHIEVEMENTS.map((achievement, index) => {
                  const progress = progressById.get(achievement.id);
                  const unlocked = progress?.unlocked ?? false;
                  const title = t(achievement.titleKey);
                  const description = t(achievement.descriptionKey);
                  const statusLabel = unlocked
                    ? t('achievements.unlockedLabel')
                    : t('achievements.lockedLabel');
                  const progressLabel = t('achievements.progressLabel', {
                    current: progress?.progress ?? 0,
                    target: achievement.target,
                  });
                  return (
                    <ListRow
                      key={achievement.id}
                      divider={index < ACHIEVEMENTS.length - 1}
                      left={<AchievementIcon achievement={achievement} unlocked={unlocked} />}
                      title={title}
                      subtitle={description}
                      right={unlocked ? <UnlockedMark /> : <ThemedText type="caption" themeColor="textSecondary" numeric>{progressLabel}</ThemedText>}
                      accessibilityLabel={`${title}, ${description}, ${statusLabel}, ${progressLabel}`}
                    />
                  );
                })}
              </Card>
            </>
          )}
        </ScrollView>
      </CenteredColumn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
  streakCard: {
    gap: Spacing.three,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakCol: {
    flex: 1,
    gap: Spacing.half,
  },
  streakDivider: {
    width: 1,
    alignSelf: 'stretch',
    marginHorizontal: Spacing.three,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

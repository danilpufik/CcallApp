import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AchievementMedalCard } from '@/components/achievements/achievement-medal-card';
import { NextAchievementCard } from '@/components/achievements/next-achievement-card';
import { ThemedText } from '@/components/themed-text';
import { CenteredColumn, EnterStagger, ScreenGlow, ScreenHeader, SectionHeader, Skeleton } from '@/components/ui';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { ACHIEVEMENTS, type AchievementDefinition, type AchievementProgress } from '@/features/achievements/achievements';
import { computeNewlyUnlocked } from '@/features/achievements/newly-unlocked';
import { pickNextAchievement } from '@/features/achievements/next-achievement';
import { loadSeenAchievements, saveSeenAchievements } from '@/features/achievements/seen-achievements-store';
import { useAchievementStats } from '@/features/achievements/use-achievement-stats';
import { useAuth } from '@/features/auth/auth-context';
import { useStreak } from '@/features/streak/use-streak';
import { useTheme } from '@/hooks/use-theme';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';

// Highest first — if more than one unlocks at once, only the biggest gets
// a celebration line.
const MILESTONE_IDS = ['streak_30', 'streak_7', 'streak_3'] as const;

/** Splits the (stable, never-reordered) achievement list into 2-wide rows
 * for the medal grid — the last row's spacer keeps an odd final card from
 * stretching to fill the whole row. */
function chunkPairs(items: AchievementDefinition[]): AchievementDefinition[][] {
  const pairs: AchievementDefinition[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    pairs.push(items.slice(i, i + 2));
  }
  return pairs;
}

export default function AchievementsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const isOnline = useIsOnline();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const streak = useStreak();
  const { achievements, stats, isLoading, isPausedWithoutData } = useAchievementStats(true);

  const progressById = new Map<string, AchievementProgress>(achievements.map((item) => [item.id, item]));
  const graceStatus = streak.graceUsedOn ? t('achievements.graceStatusUsed', { date: streak.graceUsedOn }) : t('achievements.graceStatusAvailable');

  // Computed once per screen visit, right after the first successful load —
  // "newly unlocked" never changes again for the rest of this visit, so a
  // background refetch mid-visit can't retroactively start (or stop)
  // flashing something. Persisted immediately so a revisit never re-flashes
  // the same unlock.
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[] | null>(null);
  useEffect(() => {
    if (!userId || isLoading || newlyUnlocked !== null) {
      return;
    }
    let cancelled = false;
    const unlockedIds = achievements.filter((item) => item.unlocked).map((item) => item.id);
    loadSeenAchievements(userId).then((seenIds) => {
      if (cancelled) {
        return;
      }
      setNewlyUnlocked(computeNewlyUnlocked(unlockedIds, seenIds));
      saveSeenAchievements(userId, unlockedIds);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, isLoading, achievements, newlyUnlocked]);

  const milestoneId = newlyUnlocked ? MILESTONE_IDS.find((id) => newlyUnlocked.includes(id)) : undefined;
  const milestoneAchievement = milestoneId ? ACHIEVEMENTS.find((item) => item.id === milestoneId) : undefined;

  const nextProgress = pickNextAchievement(achievements);
  const nextDefinition = nextProgress ? (ACHIEVEMENTS.find((item) => item.id === nextProgress.id) ?? null) : null;
  const next = nextProgress && nextDefinition ? { definition: nextDefinition, progress: nextProgress } : null;
  const unlockedCount = achievements.filter((item) => item.unlocked).length;
  const medalPairs = chunkPairs(ACHIEVEMENTS);

  return (
    <View style={styles.flex}>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <CenteredColumn>
          <ScreenHeader title={t('achievements.screenTitle')} onBack={() => goBackOr(router)} />
          <ScrollView contentContainerStyle={styles.content}>
            {isLoading ? (
              <>
                <Skeleton height={190} />
                <View style={styles.chipsRow}>
                  <Skeleton width={130} height={32} />
                  <Skeleton width={160} height={32} />
                </View>
                <View style={styles.gridRow}>
                  <Skeleton height={150} style={styles.flexOne} />
                  <Skeleton height={150} style={styles.flexOne} />
                </View>
                <View style={styles.gridRow}>
                  <Skeleton height={150} style={styles.flexOne} />
                  <Skeleton height={150} style={styles.flexOne} />
                </View>
              </>
            ) : isPausedWithoutData && !isOnline ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
                {t('offline.noCachedData')}
              </ThemedText>
            ) : (
              <>
                {milestoneAchievement ? (
                  <ThemedText type="small" style={[styles.milestoneBanner, { color: theme.primary }]}>
                    {t('achievements.milestoneCelebration', { title: t(milestoneAchievement.titleKey) })}
                  </ThemedText>
                ) : null}

                <EnterStagger index={0}>
                  <NextAchievementCard next={next} streakCurrent={streak.current} streakLongest={stats.longestStreak} language={i18n.language} />
                </EnterStagger>

                <EnterStagger index={1} style={styles.chipsSection}>
                  <View style={styles.chipsRow}>
                    <View
                      style={[
                        styles.pill,
                        streak.graceAvailable
                          ? { backgroundColor: theme.primarySoft, borderColor: `${theme.primary}66` }
                          : { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                      ]}>
                      <ThemedText type="small" themeColor={streak.graceAvailable ? 'onPrimarySoft' : 'text'}>
                        {`${t('achievements.graceStatusLabel')}: ${graceStatus}`}
                      </ThemedText>
                    </View>
                    <View style={[styles.pill, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
                      <ThemedText type="small">
                        {`${t('achievements.longestStreakLabel')}: ${t('streak.daysCount', { count: stats.longestStreak })}`}
                      </ThemedText>
                    </View>
                  </View>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.graceCaption}>
                    {t('achievements.graceExplanation', { status: graceStatus })}
                  </ThemedText>
                </EnterStagger>

                <SectionHeader variant="eyebrow" title={t('achievements.listTitleCount', { unlocked: unlockedCount, total: ACHIEVEMENTS.length })} />
                <EnterStagger index={2} style={styles.grid}>
                  {medalPairs.map((pair) => (
                    <View key={pair[0]!.id} style={styles.gridRow}>
                      {pair.map((definition) => {
                        const progress = progressById.get(definition.id);
                        if (!progress) {
                          return null;
                        }
                        return (
                          <AchievementMedalCard
                            key={definition.id}
                            definition={definition}
                            progress={progress}
                            isNext={next !== null && next.definition.id === definition.id}
                            justUnlocked={newlyUnlocked?.includes(definition.id) ?? false}
                          />
                        );
                      })}
                      {pair.length === 1 ? <View style={styles.flexOne} /> : null}
                    </View>
                  ))}
                </EnterStagger>
              </>
            )}
          </ScrollView>
        </CenteredColumn>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
  milestoneBanner: {
    ...interFont(600),
  },
  chipsSection: {
    gap: Spacing.two,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  pill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Layout.cardPadding,
    paddingVertical: Spacing.two,
  },
  graceCaption: {
    marginTop: -Spacing.one,
  },
  grid: {
    gap: Spacing.three,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  flexOne: {
    flex: 1,
  },
});

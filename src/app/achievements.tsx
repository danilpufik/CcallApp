import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, ZoomIn, useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ProgressTrack } from '@/components/today/progress-bar';
import { AnimatedNumber, CenteredColumn, EnterStagger, ListRow, ScreenGlow, SectionHeader, Skeleton, UnlockFlash } from '@/components/ui';
import { Spring } from '@/constants/motion';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { ACHIEVEMENTS, type AchievementProgress } from '@/features/achievements/achievements';
import { useAchievementStats } from '@/features/achievements/use-achievement-stats';
import { computeNewlyUnlocked } from '@/features/achievements/newly-unlocked';
import { loadSeenAchievements, saveSeenAchievements } from '@/features/achievements/seen-achievements-store';
import { useAuth } from '@/features/auth/auth-context';
import { useStreak } from '@/features/streak/use-streak';
import { useBreathingScale } from '@/hooks/use-breathing-scale';
import { useTheme } from '@/hooks/use-theme';
import { useIsOnline } from '@/lib/network';

const HERO_FLAME_BREATH_SCALE = 1.06;
const HERO_FLAME_BREATH_HALF_MS = 1200;
// Highest first — if more than one unlocks at once, only the biggest gets
// a celebration line.
const MILESTONE_IDS = ['streak_30', 'streak_7', 'streak_3'] as const;

/** Unlocked = filled primary circle + checkmark; locked = outlined ring +
 * lock — the per-achievement `icon` from `achievements.ts` is no longer
 * shown here (unlocked/locked state itself is the signal, per the new
 * flat-row design), but the data module still carries it for any future
 * per-type use. `justUnlocked` adds a one-time checkmark pop + particle
 * flash, for the first render after this achievement unlocked. */
function AchievementIcon({ unlocked, justUnlocked }: { unlocked: boolean; justUnlocked: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconWrap, unlocked ? { backgroundColor: theme.primary } : { borderWidth: 2, borderColor: theme.border }]}>
      {justUnlocked ? <UnlockFlash /> : null}
      {unlocked ? (
        <Animated.View
          entering={
            justUnlocked
              ? ZoomIn.springify().damping(Spring.pop.damping).stiffness(Spring.pop.stiffness).mass(Spring.pop.mass).reduceMotion(ReduceMotion.System)
              : undefined
          }>
          <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={18} tintColor={theme.onPrimary} />
        </Animated.View>
      ) : (
        <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} tintColor={theme.textSecondary} />
      )}
    </View>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.statPill, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="default" style={styles.statPillValue} numeric>
        {value}
      </ThemedText>
    </View>
  );
}

export default function AchievementsScreen() {
  const { t } = useTranslation();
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

  const heroFlameBreathScale = useBreathingScale(streak.state === 'active-logged', HERO_FLAME_BREATH_SCALE, HERO_FLAME_BREATH_HALF_MS);
  const heroFlameAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heroFlameBreathScale.get() }],
  }));

  return (
    <View style={styles.flex}>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <CenteredColumn>
          <ScrollView contentContainerStyle={styles.content}>
            {isLoading ? (
              <>
                <Skeleton height={140} />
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
                <EnterStagger index={0} style={styles.heroSection}>
                  <Animated.View style={heroFlameAnimatedStyle}>
                    <SymbolView
                      name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
                      size={40}
                      tintColor={theme.primary}
                    />
                  </Animated.View>
                  <AnimatedNumber value={streak.current} format={(n) => String(Math.round(n))} style={styles.heroNumber} maxFontSizeMultiplier={1.2} />
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('streak.daysCount', { count: streak.current })}
                  </ThemedText>
                </EnterStagger>

                <EnterStagger index={1} style={styles.statPillSection}>
                  <View style={styles.statPillRow}>
                    <StatPill label={t('achievements.longestStreakLabel')} value={t('streak.daysCount', { count: stats.longestStreak })} />
                    <StatPill label={t('achievements.graceStatusLabel')} value={graceStatus} />
                  </View>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.graceCaption}>
                    {t('achievements.graceExplanation', { status: graceStatus })}
                  </ThemedText>
                </EnterStagger>

                {milestoneAchievement ? (
                  <ThemedText type="small" style={[styles.milestoneBanner, { color: theme.primary }]}>
                    {t('achievements.milestoneCelebration', { title: t(milestoneAchievement.titleKey) })}
                  </ThemedText>
                ) : null}

                <SectionHeader title={t('achievements.listTitle')} />
                <EnterStagger index={2}>
                  {ACHIEVEMENTS.map((achievement, index) => {
                    const progress = progressById.get(achievement.id);
                    const unlocked = progress?.unlocked ?? false;
                    const title = t(achievement.titleKey);
                    const description = t(achievement.descriptionKey);
                    const current = progress?.progress ?? 0;
                    const statusLabel = unlocked ? t('achievements.unlockedLabel') : t('achievements.lockedLabel');
                    const progressLabel = t('achievements.progressLabel', { current, target: achievement.target });
                    const widthPercent = Math.min(100, (current / achievement.target) * 100);
                    const justUnlocked = newlyUnlocked?.includes(achievement.id) ?? false;

                    return (
                      <View key={achievement.id} style={styles.achievementRow}>
                        <ListRow
                          divider={index < ACHIEVEMENTS.length - 1 && unlocked}
                          left={<AchievementIcon unlocked={unlocked} justUnlocked={justUnlocked} />}
                          title={title}
                          subtitle={description}
                          right={
                            unlocked ? (
                              <ThemedText type="caption" style={{ color: theme.primary }}>
                                {statusLabel}
                              </ThemedText>
                            ) : (
                              <ThemedText type="caption" themeColor="textSecondary" numeric>
                                {progressLabel}
                              </ThemedText>
                            )
                          }
                          accessibilityLabel={`${title}, ${description}, ${statusLabel}, ${progressLabel}`}
                        />
                        {!unlocked ? (
                          <View style={[styles.lockedProgressTrack, index < ACHIEVEMENTS.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
                            <ProgressTrack widthPercent={widthPercent} color={theme.primary} thickness="thin" />
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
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
  heroSection: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.four,
  },
  heroNumber: {
    fontSize: 64,
    letterSpacing: -1.5,
    ...interFont(600),
  },
  statPillSection: {
    gap: Spacing.two,
  },
  statPillRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  statPill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.half,
  },
  statPillValue: {
    ...interFont(600),
  },
  graceCaption: {
    marginTop: -Spacing.one,
  },
  milestoneBanner: {
    ...interFont(600),
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementRow: {
    gap: 0,
  },
  lockedProgressTrack: {
    paddingBottom: Spacing.two,
  },
});

import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ProgressTrack } from '@/components/today/progress-bar';
import { AnimatedNumber } from '@/components/ui';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { isStreakAchievement, type AchievementDefinition, type AchievementProgress } from '@/features/achievements/achievements';
import { useTheme } from '@/hooks/use-theme';

type NextAchievementCardProps = {
  /** The closest-to-unlocking achievement (from `pickNextAchievement`) —
   * `null` once everything is unlocked, which swaps the whole card for a
   * "all done" variant built around the current streak instead. */
  next: { definition: AchievementDefinition; progress: AchievementProgress } | null;
  streakCurrent: number;
  streakLongest: number;
  language: string;
};

export function NextAchievementCard({ next, streakCurrent, streakLongest, language }: NextAchievementCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (next === null) {
    return (
      <View style={[styles.card, { borderColor: `${theme.primary}73`, backgroundColor: theme.primarySoft }]}>
        <ThemedText type="headline" themeColor="onPrimarySoft" style={styles.title}>
          {t('achievements.allUnlockedTitle')}
        </ThemedText>
        <AnimatedNumber
          value={streakCurrent}
          format={(n) => String(Math.round(n))}
          themeColor="onPrimarySoft"
          style={styles.bigNumber}
          maxFontSizeMultiplier={1.2}
        />
        <ThemedText type="small" themeColor="onPrimarySoft">
          {t('streak.daysCount', { count: streakCurrent })}
        </ThemedText>
      </View>
    );
  }

  const { definition, progress } = next;
  const widthPercent = Math.min(100, (progress.progress / progress.target) * 100);
  const isStreak = isStreakAchievement(definition.id);

  return (
    <View style={[styles.card, { borderColor: `${theme.primary}73`, backgroundColor: theme.primarySoft }]}>
      <ThemedText type="label" themeColor="onPrimarySoft" style={styles.eyebrow}>
        {t('achievements.nextTitle').toLocaleUpperCase(language)}
      </ThemedText>
      <ThemedText type="headline" themeColor="onPrimarySoft" style={styles.title}>
        {t(definition.titleKey)}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t(definition.descriptionKey)}
      </ThemedText>

      <View style={styles.progressRow}>
        <AnimatedNumber
          value={progress.progress}
          format={(n) => String(Math.round(n))}
          themeColor="onPrimarySoft"
          style={styles.bigNumber}
          maxFontSizeMultiplier={1.2}
        />
        <ThemedText type="small" themeColor="onPrimarySoft" style={styles.progressTail}>
          {t('achievements.nextOfTarget', { target: progress.target })}
        </ThemedText>
      </View>
      <ProgressTrack widthPercent={widthPercent} color={theme.primary} />

      {isStreak ? (
        <View style={styles.footerRow}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('achievements.streakSummary', {
              current: t('streak.daysCount', { count: streakCurrent }),
              longest: t('streak.daysCount', { count: streakLongest }),
            })}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numeric>
            {t('achievements.remaining', { days: t('streak.daysCount', { count: progress.target - progress.progress }) })}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: 18,
    gap: Spacing.two,
  },
  eyebrow: {
    letterSpacing: 0.8,
  },
  title: {
    letterSpacing: -0.3,
    marginTop: -Spacing.one,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  bigNumber: {
    fontSize: 44,
    letterSpacing: -0.5,
    ...interFont(600),
  },
  progressTail: {
    marginBottom: 6,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.one,
  },
});

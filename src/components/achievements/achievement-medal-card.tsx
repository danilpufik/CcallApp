import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, ZoomIn } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { ProgressTrack } from '@/components/today/progress-bar';
import { UnlockFlash } from '@/components/ui';
import { Spring } from '@/constants/motion';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { isStreakAchievement, type AchievementDefinition, type AchievementProgress } from '@/features/achievements/achievements';
import { useTheme } from '@/hooks/use-theme';

const MEDAL_SIZE = 64;
const MEDAL_ICON_SIZE = 28;
// Dims the medal alone (never the card's text) so a locked achievement
// still reads clearly — just visually quieter than an unlocked/next one.
const LOCKED_MEDAL_OPACITY = 0.75;

type AchievementMedalCardProps = {
  definition: AchievementDefinition;
  progress: AchievementProgress;
  /** The one achievement `pickNextAchievement` picked — always `false` when
   * `progress.unlocked` is `true` (a next pick is always still locked). */
  isNext: boolean;
  justUnlocked: boolean;
  style?: StyleProp<ViewStyle>;
};

export function AchievementMedalCard({ definition, progress, isNext, justUnlocked, style }: AchievementMedalCardProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const title = t(definition.titleKey);
  const description = t(definition.descriptionKey);
  const statusLabel = progress.unlocked ? t('achievements.unlockedLabel') : t('achievements.lockedLabel');
  const progressLabel = t('achievements.progressLabel', { current: progress.progress, target: progress.target });
  const widthPercent = Math.min(100, (progress.progress / progress.target) * 100);
  const isStreak = isStreakAchievement(definition.id);
  const tinted = progress.unlocked || isNext;
  const medalContentColor = tinted ? theme.onPrimarySoft : theme.textSecondary;

  const medalContent = isStreak ? (
    <ThemedText numeric style={[styles.medalNumber, { color: medalContentColor }]}>
      {definition.target}
    </ThemedText>
  ) : (
    <SymbolView name={definition.icon} size={MEDAL_ICON_SIZE} tintColor={medalContentColor} />
  );

  return (
    <View
      style={[styles.card, { borderColor: theme.border, backgroundColor: theme.backgroundElement }, style]}
      accessible
      accessibilityLabel={`${title}, ${description}, ${statusLabel}, ${progressLabel}`}>
      <View
        style={[
          styles.medal,
          progress.unlocked
            ? { backgroundColor: theme.primarySoft, borderWidth: 2, borderColor: theme.primary }
            : isNext
              ? { backgroundColor: theme.primarySoft, borderWidth: 1, borderColor: theme.primary, borderStyle: 'dashed' }
              : { backgroundColor: theme.muted, borderWidth: 2, borderColor: theme.border, borderStyle: 'dashed', opacity: LOCKED_MEDAL_OPACITY },
        ]}>
        {progress.unlocked && justUnlocked ? <UnlockFlash /> : null}
        {progress.unlocked && justUnlocked ? (
          <Animated.View
            entering={ZoomIn.springify().damping(Spring.pop.damping).stiffness(Spring.pop.stiffness).mass(Spring.pop.mass).reduceMotion(ReduceMotion.System)}>
            {medalContent}
          </Animated.View>
        ) : (
          medalContent
        )}
      </View>

      <ThemedText type="small" style={styles.title} numberOfLines={2}>
        {title}
      </ThemedText>

      {progress.unlocked ? (
        <ThemedText type="caption" themeColor="onPrimarySoft">
          {t('achievements.unlockedLabel')}
        </ThemedText>
      ) : isNext ? (
        <>
          <ThemedText type="caption" themeColor="onPrimarySoft" style={styles.nextBadge}>
            {t('achievements.nextBadge').toLocaleUpperCase(i18n.language)}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numeric>
            {progressLabel}
          </ThemedText>
          <View style={styles.trackWrap}>
            <ProgressTrack widthPercent={widthPercent} color={theme.primary} thickness="thin" />
          </View>
        </>
      ) : (
        <>
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2} style={styles.description}>
            {description}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" numeric>
            {progressLabel}
          </ThemedText>
          <View style={styles.trackWrap}>
            <ProgressTrack widthPercent={widthPercent} color={theme.primary} thickness="thin" />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: Spacing.one,
  },
  medal: {
    width: MEDAL_SIZE,
    height: MEDAL_SIZE,
    borderRadius: MEDAL_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  medalNumber: {
    fontSize: 20,
    ...interFont(600),
  },
  title: {
    textAlign: 'center',
    ...interFont(600),
  },
  nextBadge: {
    // 700 isn't in the available weight set — 600 is the heaviest Inter cut
    // this app ships, same as every other caps label in the design.
    fontSize: 10,
    letterSpacing: 0.6,
    ...interFont(600),
  },
  description: {
    textAlign: 'center',
  },
  trackWrap: {
    width: '100%',
    marginTop: Spacing.half,
  },
});

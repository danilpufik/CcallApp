import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MonthCalendarCard } from '@/components/profile/month-calendar-card';
import { ProfileMenuCard } from '@/components/profile/profile-menu-card';
import { ProfilePlanCard } from '@/components/profile/profile-plan-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { EnterStagger, ScreenGlow, Skeleton } from '@/components/ui';
import { BottomTabInset, Layout, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { useAdaptiveCheckIn } from '@/features/adaptive/use-adaptive-check-in';
import { setFastingEnabled, setProtocol, useFastingState } from '@/features/fasting/fasting-store';
import { useDailyTotals } from '@/features/food-log/use-daily-totals';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { buildMonthCalendar } from '@/features/profile/month-calendar';
import { computeMonthStats } from '@/features/profile/month-stats';
import { useProfile } from '@/features/profile/use-profile';
import { useStreak } from '@/features/streak/use-streak';
import { getGoalFraction } from '@/features/weight-log/goal-progress';
import { useWeightLogs } from '@/features/weight-log/use-weight-logs';
import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { getLocalDateString } from '@/lib/date';
import { formatSignedDecimal } from '@/lib/format-number';
import { setThemePreference } from '@/lib/theme-store';
import { kgToLb } from '@/lib/units';

const CALENDAR_WINDOW_DAYS = 31; // always covers the 1st of the current month
const WEIGHT_LOOKBACK_DAYS = 30;

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
  const colorScheme = useEffectiveColorScheme();
  const profileQuery = useProfile();
  const fastingState = useFastingState();
  const weightLogsQuery = useWeightLogs(WEIGHT_LOOKBACK_DAYS);
  const monthTotalsQuery = useDailyTotals(CALENDAR_WINDOW_DAYS);
  // Same grace-aware streak as the "Сьогодні" badge (features/streak) — one
  // shared source so screens never disagree on the count.
  const streak = useStreak();

  const adaptiveCheckIn = useAdaptiveCheckIn();

  const profile = profileQuery.data;
  const isLoading = profileQuery.isLoading || weightLogsQuery.isLoading || monthTotalsQuery.isLoading;
  const loadError = profileQuery.error ?? weightLogsQuery.error ?? monthTotalsQuery.error;
  const isPausedWithoutData =
    (profileQuery.fetchStatus === 'paused' && profile === undefined) ||
    (monthTotalsQuery.fetchStatus === 'paused' && monthTotalsQuery.data === undefined);

  const isImperial = profile?.units_preference === 'imperial';
  const unit = isImperial ? 'lb' : t('common.kg');
  const toDisplay = (kg: number) => (isImperial ? kgToLb(kg) : kg);

  const weightLogs = weightLogsQuery.data ?? [];
  const latestEntry = weightLogs.length > 0 ? weightLogs[weightLogs.length - 1] : null;
  const currentWeightKg = latestEntry?.weight_kg ?? profile?.weight_kg ?? null;
  const goalWeightKg = profile?.goal_weight_kg ?? null;

  const macroTargets = profile ? resolveMacroTargets(profile) : null;

  const today = getLocalDateString();
  const dailyTotals = monthTotalsQuery.data ?? [];
  const calendar = buildMonthCalendar(
    dailyTotals.map((day) => day.date),
    today,
  );

  const currentMonthPrefix = today.slice(0, 7); // 'YYYY-MM'
  const monthStats = computeMonthStats(dailyTotals.filter((day) => day.date.startsWith(currentMonthPrefix)));

  // `startKg` is `profile.weight_kg`, fixed since onboarding — same anchor
  // the "Прогрес" hero card's bar uses (see getGoalFraction's own contract).
  const goalFraction = profile ? getGoalFraction(profile.weight_kg, currentWeightKg, goalWeightKg) : 0;
  const showProgress = currentWeightKg !== null && goalWeightKg !== null;

  const adaptiveMessage =
    adaptiveCheckIn.result?.status === 'ok'
      ? t('adaptive.summarySuggestion', { delta: formatSignedDecimal(adaptiveCheckIn.result.deltaFromCurrent, i18n.language, 0) })
      : adaptiveCheckIn.result?.status === 'on-track'
        ? t('adaptive.summaryOnTrack')
        : null;

  const showStreakChip = !streak.isLoading && streak.current > 0;
  const streakAccessibilityLabel =
    streak.state === 'active-logged'
      ? t('streak.badgeLoggedA11y', { count: streak.current })
      : t('streak.badgePendingA11y', { count: streak.current });

  return (
    <ThemedView style={styles.container}>
      <ScreenGlow />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <ThemedText type="title">{t('profile.title')}</ThemedText>
            <Pressable
              onPress={() => setThemePreference(colorScheme === 'dark' ? 'light' : 'dark')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('theme.toggleButtonLabel')}
              style={({ pressed }) => [styles.themeButton, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
              <SymbolView
                name={{
                  ios: colorScheme === 'dark' ? 'sun.max' : 'moon',
                  android: colorScheme === 'dark' ? 'light_mode' : 'dark_mode',
                  web: colorScheme === 'dark' ? 'light_mode' : 'dark_mode',
                }}
                size={20}
                tintColor={theme.text}
              />
            </Pressable>
          </View>

          {isLoading ? (
            <>
              <Skeleton height={300} />
              <Skeleton height={150} />
              <Skeleton height={220} />
            </>
          ) : loadError ? (
            <ThemedText type="small" themeColor="danger" style={styles.statusText}>
              {t('common.loadError')}
            </ThemedText>
          ) : isPausedWithoutData ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.statusText}>
              {t('offline.noCachedData')}
            </ThemedText>
          ) : profile ? (
            <>
              <EnterStagger index={0}>
                <MonthCalendarCard
                  calendar={calendar}
                  averageCalories={monthStats.averageCalories}
                  streakCount={streak.current}
                  showStreakChip={showStreakChip}
                  streakAccessibilityLabel={streakAccessibilityLabel}
                  onStreakPress={() => router.push('/achievements')}
                  language={i18n.language}
                />
              </EnterStagger>

              {macroTargets ? (
                <EnterStagger index={1}>
                  <ProfilePlanCard
                    calorieTarget={profile.daily_calorie_target}
                    currentWeightDisplay={currentWeightKg !== null ? toDisplay(currentWeightKg) : null}
                    goalWeightDisplay={goalWeightKg !== null ? toDisplay(goalWeightKg) : null}
                    unit={unit}
                    showProgress={showProgress}
                    progressFraction={goalFraction}
                    macros={{ proteinG: macroTargets.proteinG, carbsG: macroTargets.carbsG, fatG: macroTargets.fatG }}
                    adaptiveMessage={adaptiveMessage}
                    language={i18n.language}
                  />
                </EnterStagger>
              ) : null}

              <EnterStagger index={2}>
                <ProfileMenuCard
                  onAchievementsPress={() => router.push('/achievements')}
                  fastingEnabled={fastingState.enabled}
                  onFastingToggle={setFastingEnabled}
                  fastingProtocolHours={fastingState.protocolHours}
                  onFastingProtocolChange={setProtocol}
                  onRemindersPress={() => router.push('/reminders')}
                  onSettingsPress={() => router.push('/settings')}
                />
              </EnterStagger>
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: Layout.screenPadding,
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.three + TopTabInset,
    paddingBottom: Layout.cardGap,
  },
  themeButton: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    borderRadius: Layout.minTouch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  // Cancels `safeArea`'s own `paddingHorizontal` so the ScrollView spans its
  // full width — otherwise iOS draws the scroll indicator deep into the
  // content, over chips/text, instead of at the screen edge. `content`'s own
  // `paddingHorizontal` below restores every child's prior inset.
  scroll: {
    marginHorizontal: -Layout.screenPadding,
  },
  content: {
    gap: Layout.cardGap,
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  statusText: {
    paddingVertical: Spacing.four,
    textAlign: 'center',
  },
});

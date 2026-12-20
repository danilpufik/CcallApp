import { useIsMutating } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { LanguagePicker } from '@/components/form/language-picker';
import { SettingsGroupCard } from '@/components/settings/settings-group-card';
import { ChevronRight, SettingsRow, SettingsRowIcon } from '@/components/settings/settings-row';
import { ThemedText } from '@/components/themed-text';
import { DashedNote, EnterStagger, FormScreen, PillTabs, PressableScale, ScreenHeader, SectionHeader, Toggle, useConfirmDialog } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { deleteAccountConfirm, signOutConfirm } from '@/features/auth/confirm-messages';
import { getActivityLevelOptions } from '@/features/onboarding/activity-levels';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
import { getProfileHeader } from '@/features/settings/profile-header';
import { useTheme } from '@/hooks/use-theme';
import { changeAppLanguage } from '@/i18n';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { getEdgeFunctionErrorMessage } from '@/lib/edge-function-error';
import { formatCompactDecimal, formatNumber } from '@/lib/format-number';
import { setHapticsEnabled, useHapticsEnabled } from '@/lib/haptics-store';
import { goBackOr } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';
import type { ThemePreference } from '@/lib/theme-preference';
import { setThemePreference, useThemePreference } from '@/lib/theme-store';
import { kgToLb, mlToFlOz } from '@/lib/units';
import { getWaterGoalMl } from '@/lib/water';

const WATER_LITERS_THRESHOLD_ML = 1000;

/** The redesigned (D33) Settings screen: a tappable profile header + two
 * "Норма"/"Ціль" chips, then four grouped cards of icon rows — every field
 * that's edited inline still lives on its own push screen (`settings-plan`,
 * `settings-macros`, `settings-water`, `settings-activity`,
 * `settings-account`), reached by tapping a row. This screen only ever
 * reads `useProfile()` — it never mutates it — so its rows simply reflect
 * whatever the subpages last saved. */
export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { session } = useAuth();
  const [languageOpen, setLanguageOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const profileQuery = useProfile();
  const profile = profileQuery.data;
  const pendingMutationCount = useIsMutating();

  const themePreference = useThemePreference();
  const hapticsEnabled = useHapticsEnabled();
  const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: t('theme.system') },
    { value: 'light', label: t('theme.light') },
    { value: 'dark', label: t('theme.dark') },
  ];
  const currentLanguage = SUPPORTED_LANGUAGES.find((lang) => lang.code === i18n.language);
  const activityLevelOptions = useMemo(() => getActivityLevelOptions(t), [t]);

  const isAnonymous = session?.user.is_anonymous === true;

  async function performDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error: invokeError } = await supabase.functions.invoke('delete-account');
      if (invokeError) {
        throw invokeError;
      }
      // 'local': the account is already gone server-side, so there is no
      // server session to revoke — and a network round-trip here could stall.
      await supabase.auth.signOut({ scope: 'local' });
      // The auth guard in the root layout reacts to the cleared session on its own.
    } catch (e) {
      const rawMessage = await getEdgeFunctionErrorMessage(e);
      setDeleteError(rawMessage !== null ? getAuthErrorMessage(rawMessage, t) : t('common.genericError'));
    } finally {
      setDeleting(false);
    }
  }

  async function doSignOut() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    setSignOutError(null);
    try {
      // 'local' clears this device's session without a server round-trip.
      // The default (global) scope calls the network first and, when that
      // call fails (offline, tunnel hiccup), returns an error WITHOUT
      // signing out — the button then looks dead.
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) {
        throw error;
      }
      // The auth guard in the root layout reacts to SIGNED_OUT on its own.
    } catch {
      setSignOutError(t('common.genericError'));
      setSigningOut(false);
    }
  }

  const signOutResult = signOutConfirm({ isAnonymous, pendingCount: pendingMutationCount });
  const deleteResult = deleteAccountConfirm({ pendingCount: pendingMutationCount });
  const { confirm } = useConfirmDialog();

  function confirmMessageText(baseKey: string | null, showUnsynced: boolean): string {
    const parts: string[] = [];
    if (baseKey) {
      parts.push(t(baseKey));
    }
    if (showUnsynced) {
      parts.push(t('sync.unsyncedChangesWarning', { count: pendingMutationCount }));
    }
    return parts.join(' ');
  }

  function handleSignOutPress() {
    // Clearing the cache on SIGNED_OUT (see auth-context.tsx) would also
    // drop any not-yet-synced change, so a signed-in user who normally
    // signs out without confirmation still gets asked when that's at stake.
    if (!signOutResult.needsConfirm) {
      doSignOut();
      return;
    }
    confirm({
      title: t('settings.signOut'),
      message: confirmMessageText(signOutResult.baseKey, signOutResult.showUnsynced),
      confirmLabel: t('settings.signOut'),
      onConfirm: doSignOut,
    });
  }

  function handleDeleteAccountPress() {
    confirm({
      title: t('settings.deleteAccountTitle'),
      message: confirmMessageText(deleteResult.baseKey, deleteResult.showUnsynced),
      confirmLabel: t('settings.deleteAccountTitle'),
      onConfirm: performDeleteAccount,
    });
  }

  if (!session) {
    return null;
  }

  const activityLevelLabel = profile ? activityLevelOptions.find((option) => option.value === profile.activity_level)?.label : undefined;
  const goalWeightValue = profile
    ? profile.units_preference === 'imperial'
      ? `${kgToLb(profile.goal_weight_kg).toFixed(1)} lb`
      : `${profile.goal_weight_kg} ${t('common.kg')}`
    : undefined;
  const unitsValueLabel = profile ? (profile.units_preference === 'imperial' ? t('settings.unitsImperial') : t('settings.unitsMetric')) : undefined;
  const macroTargets = profile ? resolveMacroTargets(profile) : null;

  const waterGoalMl = profile ? getWaterGoalMl(profile) : null;
  const isWaterImperial = profile?.units_preference === 'imperial';
  const waterValueLabel =
    waterGoalMl === null
      ? undefined
      : isWaterImperial
        ? `${Math.round(mlToFlOz(waterGoalMl))} fl oz`
        : waterGoalMl >= WATER_LITERS_THRESHOLD_ML
          ? `${formatCompactDecimal(waterGoalMl / 1000, i18n.language, 2)} ${t('common.liters')}`
          : `${waterGoalMl} ${t('common.ml')}`;

  const guestName = t('settings.guestName');
  const profileHeader = getProfileHeader({ isAnonymous, email: session.user.email, guestName });
  const profileLinked = !isAnonymous && !!session.user.email?.trim();
  const profileSubtitle = profileLinked ? t('settings.profileLinked') : t('settings.profileNotLinked');
  const chipNormValue = profile ? `${formatNumber(profile.daily_calorie_target, i18n.language)} ${t('common.kcal')}` : '—';
  const chipGoalValue = profile ? goalWeightValue : '—';

  return (
    <FormScreen header={<ScreenHeader title={t('modals.settings')} onBack={() => goBackOr(router)} />}>
      <EnterStagger index={0} style={styles.section}>
        <PressableScale
          onPress={() => router.push('/settings-account')}
          accessibilityRole="button"
          accessibilityLabel={`${profileHeader.displayName}, ${profileSubtitle}`}
          style={({ pressed }) => [styles.headerRow, pressed && styles.pressed]}>
          <View style={[styles.avatar, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}>
            <ThemedText type="headline" themeColor="onPrimarySoft" style={styles.avatarLetter}>
              {profileHeader.letter}
            </ThemedText>
          </View>
          <View style={styles.headerTitles}>
            <ThemedText type="subtitle" numberOfLines={1}>
              {profileHeader.displayName}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {profileSubtitle}
            </ThemedText>
          </View>
        </PressableScale>

        <View style={styles.chipsRow}>
          <PressableScale
            onPress={() => router.push('/settings-plan')}
            accessibilityRole="button"
            accessibilityLabel={`${t('settings.chipNorm')}, ${chipNormValue}`}
            style={({ pressed }) => [styles.chip, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && styles.pressed]}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('settings.chipNorm')}
            </ThemedText>
            <ThemedText type="default" numberOfLines={1} style={styles.chipValue}>
              {chipNormValue}
            </ThemedText>
          </PressableScale>
          <PressableScale
            onPress={() => router.push('/settings-plan')}
            accessibilityRole="button"
            accessibilityLabel={`${t('settings.chipGoal')}, ${chipGoalValue}`}
            style={({ pressed }) => [styles.chip, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && styles.pressed]}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('settings.chipGoal')}
            </ThemedText>
            <ThemedText type="default" numberOfLines={1} style={styles.chipValue}>
              {chipGoalValue}
            </ThemedText>
          </PressableScale>
        </View>
      </EnterStagger>

      <EnterStagger index={1} style={styles.section}>
        <SectionHeader title={t('settings.planTitle')} variant="eyebrow" />
        {profileQuery.isLoading ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('common.loading')}
          </ThemedText>
        ) : profileQuery.fetchStatus === 'paused' && profile === undefined ? (
          <DashedNote label={t('offline.noCachedData')} />
        ) : profile && macroTargets ? (
          <SettingsGroupCard>
            <SettingsRow
              icon={{ ios: 'target', android: 'flag', web: 'flag' }}
              iconBg="primarySoft"
              iconTint="onPrimarySoft"
              title={t('settings.dailyCalorieTarget')}
              value={`${formatNumber(profile.daily_calorie_target, i18n.language)} ${t('common.kcal')}`}
              onPress={() => router.push('/settings-plan')}
              divider
            />
            <SettingsRow
              icon={{ ios: 'scalemass', android: 'monitor_weight', web: 'monitor_weight' }}
              iconBg="carbsSoft"
              iconTint="onCarbsSoft"
              title={t('settings.goalWeightLabel')}
              value={goalWeightValue}
              onPress={() => router.push('/settings-plan')}
              divider
            />
            <SettingsRow
              icon={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
              iconBg="fatSoft"
              iconTint="onFatSoft"
              title={t('settings.timeframeLabel')}
              value={`${profile.timeframe_weeks} ${t('settings.weeksSuffix')}`}
              onPress={() => router.push('/settings-plan')}
              divider
            />
            <SettingsRow
              icon={{ ios: 'figure.run', android: 'directions_run', web: 'directions_run' }}
              iconBg="proteinSoft"
              iconTint="onProteinSoft"
              title={t('settings.activityLevelLabel')}
              value={activityLevelLabel}
              onPress={() => router.push('/settings-plan')}
              divider
            />
            <SettingsRow
              icon={{ ios: 'chart.pie.fill', android: 'pie_chart', web: 'pie_chart' }}
              iconBg="primarySoft"
              iconTint="onPrimarySoft"
              title={t('settings.macroTargetsTitle')}
              onPress={() => router.push('/settings-macros')}
              right={
                <View style={styles.valueChevronRow}>
                  <MacroTargetsValue proteinG={macroTargets.proteinG} carbsG={macroTargets.carbsG} fatG={macroTargets.fatG} language={i18n.language} />
                  <ChevronRight />
                </View>
              }
              divider
            />
            <SettingsRow
              icon={{ ios: 'ruler', android: 'straighten', web: 'straighten' }}
              iconBg="carbsSoft"
              iconTint="onCarbsSoft"
              title={t('settings.unitsLabel')}
              value={unitsValueLabel}
              onPress={() => router.push('/settings-plan')}
            />
          </SettingsGroupCard>
        ) : null}
      </EnterStagger>

      <EnterStagger index={2} style={styles.section}>
        <SectionHeader title={t('settings.habitsTitle')} variant="eyebrow" />
        <SettingsGroupCard>
          <SettingsRow
            icon={{ ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }}
            iconBg="fatSoft"
            iconTint="onFatSoft"
            title={t('water.title')}
            value={waterValueLabel}
            onPress={() => router.push('/settings-water')}
            divider
          />
          <SettingsRow
            icon={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }}
            iconBg="proteinSoft"
            iconTint="onProteinSoft"
            title={t('workouts.title')}
            onPress={() => router.push('/settings-activity')}
            divider
          />
          <SettingsRow
            icon={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
            iconBg="primarySoft"
            iconTint="onPrimarySoft"
            title={t('reminders.title')}
            onPress={() => router.push('/reminders')}
            divider
          />
          <SettingsRow
            icon={{ ios: 'square.and.arrow.up', android: 'ios_share', web: 'ios_share' }}
            iconBg="carbsSoft"
            iconTint="onCarbsSoft"
            title={t('dataExport.settingsLink')}
            onPress={() => router.push('/export-data')}
          />
        </SettingsGroupCard>
      </EnterStagger>

      <EnterStagger index={3} style={styles.section}>
        <SectionHeader title={t('settings.appTitle')} variant="eyebrow" />
        <SettingsGroupCard>
          <SettingsRow
            icon={{ ios: 'globe', android: 'language', web: 'language' }}
            iconBg="fatSoft"
            iconTint="onFatSoft"
            title={t('settings.language')}
            onPress={() => setLanguageOpen((prev) => !prev)}
            divider
            right={
              <View style={styles.valueChevronRow}>
                <ThemedText type="default" themeColor="textSecondary" numeric>
                  {currentLanguage?.nativeLabel}
                </ThemedText>
                <SymbolView
                  name={{
                    ios: languageOpen ? 'chevron.up' : 'chevron.down',
                    android: languageOpen ? 'expand_less' : 'expand_more',
                    web: languageOpen ? 'expand_less' : 'expand_more',
                  }}
                  size={18}
                  tintColor={theme.textSecondary}
                />
              </View>
            }
          />
          {languageOpen ? (
            <Animated.View
              entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              style={styles.languagePickerWrap}>
              <LanguagePicker
                value={i18n.language as LanguageCode}
                onChange={(code) => {
                  changeAppLanguage(code);
                  setLanguageOpen(false);
                }}
              />
            </Animated.View>
          ) : null}

          <View style={[styles.themeBlock, { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
            <View style={styles.themeHeaderRow}>
              <SettingsRowIcon icon={{ ios: 'paintpalette.fill', android: 'palette', web: 'palette' }} bg="proteinSoft" tint="onProteinSoft" />
              <ThemedText type="default">{t('theme.title')}</ThemedText>
            </View>
            <PillTabs options={THEME_OPTIONS} value={themePreference} onChange={setThemePreference} />
          </View>

          {Platform.OS !== 'web' ? (
            <SettingsRow
              icon={{ ios: 'iphone.radiowaves.left.and.right', android: 'vibration', web: 'vibration' }}
              iconBg="primarySoft"
              iconTint="onPrimarySoft"
              title={t('settings.hapticsLabel')}
              onPress={() => setHapticsEnabled(!hapticsEnabled)}
              right={<Toggle value={hapticsEnabled} onValueChange={setHapticsEnabled} accessibilityLabel={t('settings.hapticsLabel')} />}
            />
          ) : null}
        </SettingsGroupCard>
      </EnterStagger>

      <EnterStagger index={4} style={styles.section}>
        <SectionHeader title={t('settings.accountTitle')} variant="eyebrow" />
        <SettingsGroupCard>
          <SettingsRow
            icon={{ ios: 'envelope.fill', android: 'mail', web: 'mail' }}
            iconBg="carbsSoft"
            iconTint="onCarbsSoft"
            title={t('settings.linkAccountRowLabel')}
            value={isAnonymous ? t('settings.emailLabel') : (session.user.email ?? undefined)}
            onPress={() => router.push('/settings-account')}
            divider
          />
          <View>
            {signOutError ? (
              <ThemedText type="small" themeColor="danger" style={styles.dangerNotice}>
                {signOutError}
              </ThemedText>
            ) : null}
            <SettingsRow
              icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
              iconBg="muted"
              iconTint="danger"
              danger
              title={signingOut ? '...' : t('settings.signOut')}
              accessibilityLabel={t('settings.signOut')}
              onPress={handleSignOutPress}
              disabled={signingOut}
              divider
            />
          </View>
          <View>
            {deleteError ? (
              <Animated.View entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                <ThemedText type="small" themeColor="danger" style={styles.dangerNotice}>
                  {deleteError}
                </ThemedText>
              </Animated.View>
            ) : null}
            <SettingsRow
              icon={{ ios: 'trash.fill', android: 'delete', web: 'delete' }}
              iconBg="muted"
              iconTint="danger"
              danger
              title={deleting ? '...' : t('settings.deleteAccountTitle')}
              accessibilityLabel={t('settings.deleteAccountTitle')}
              onPress={handleDeleteAccountPress}
              disabled={deleting}
            />
          </View>
        </SettingsGroupCard>
      </EnterStagger>
    </FormScreen>
  );
}

function MacroTargetsValue({ proteinG, carbsG, fatG, language }: { proteinG: number; carbsG: number; fatG: number; language: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={styles.macroValueRow}>
      <ThemedText type="small" numeric style={{ color: theme.protein }}>
        {t('today.proteinShort')} {formatNumber(Math.round(proteinG), language)}
      </ThemedText>
      <ThemedText type="small" numeric style={{ color: theme.carbs }}>
        {t('today.carbsShort')} {formatNumber(Math.round(carbsG), language)}
      </ThemedText>
      <ThemedText type="small" numeric style={{ color: theme.fat }}>
        {t('today.fatShort')} {formatNumber(Math.round(fatG), language)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarLetter: {
    fontSize: 24,
    ...interFont(600),
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.half,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  chip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    gap: Spacing.half,
  },
  chipValue: {
    fontSize: 17,
    ...interFont(600),
  },
  valueChevronRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  macroValueRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  languagePickerWrap: {
    paddingVertical: Spacing.two,
  },
  themeBlock: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  themeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  dangerNotice: {
    paddingTop: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { useIsMutating } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { LanguagePicker } from '@/components/form/language-picker';
import { ThemedText } from '@/components/themed-text';
import { DashedNote, EnterStagger, FormScreen, ListRow, PillTabs, PressableScale, ScreenHeader, SectionHeader, Toggle, useConfirmDialog } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { deleteAccountConfirm, signOutConfirm } from '@/features/auth/confirm-messages';
import { getActivityLevelOptions } from '@/features/onboarding/activity-levels';
import { resolveMacroTargets } from '@/features/profile/macro-targets';
import { useProfile } from '@/features/profile/use-profile';
import { useTheme } from '@/hooks/use-theme';
import { changeAppLanguage } from '@/i18n';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { getEdgeFunctionErrorMessage } from '@/lib/edge-function-error';
import { formatNumber } from '@/lib/format-number';
import { setHapticsEnabled, useHapticsEnabled } from '@/lib/haptics-store';
import { goBackOr } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';
import type { ThemePreference } from '@/lib/theme-preference';
import { setThemePreference, useThemePreference } from '@/lib/theme-store';
import { kgToLb } from '@/lib/units';

/** The redesigned (D10) Settings screen: flat summary rows only, grouped
 * under three eyebrow sections — every field that used to be edited inline
 * here now lives on its own push screen (`settings-plan`, `settings-macros`,
 * `settings-water`, `settings-activity`, `settings-account`), reached by
 * tapping a row. This screen only ever reads `useProfile()` — it never
 * mutates it — so its rows simply reflect whatever the subpages last saved. */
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

  return (
    <FormScreen header={<ScreenHeader title={t('modals.settings')} onBack={() => goBackOr(router)} />}>
      <EnterStagger index={0} style={styles.section}>
        <SectionHeader title={t('settings.planTitle')} variant="eyebrow" />
        {profileQuery.isLoading ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('common.loading')}
          </ThemedText>
        ) : profileQuery.fetchStatus === 'paused' && profile === undefined ? (
          <DashedNote label={t('offline.noCachedData')} />
        ) : profile && macroTargets ? (
          <View>
            <ListRow
              title={t('settings.dailyCalorieTarget')}
              value={`${formatNumber(profile.daily_calorie_target, i18n.language)} ${t('common.kcal')}`}
              onPress={() => router.push('/settings-plan')}
              divider
            />
            <ListRow title={t('settings.goalWeightLabel')} value={goalWeightValue} onPress={() => router.push('/settings-plan')} divider />
            <ListRow
              title={t('settings.activityLevelLabel')}
              onPress={() => router.push('/settings-plan')}
              right={
                <View style={styles.valueChevronRow}>
                  <ThemedText type="default" themeColor="textSecondary" numberOfLines={1}>
                    {activityLevelLabel}
                  </ThemedText>
                  <ChevronRight />
                </View>
              }
              divider
            />
            <ListRow
              title={t('settings.macroTargetsTitle')}
              onPress={() => router.push('/settings-macros')}
              right={
                <View style={styles.valueChevronRow}>
                  <MacroTargetsValue
                    proteinG={macroTargets.proteinG}
                    carbsG={macroTargets.carbsG}
                    fatG={macroTargets.fatG}
                    language={i18n.language}
                  />
                  <ChevronRight />
                </View>
              }
            />
          </View>
        ) : null}
      </EnterStagger>

      <EnterStagger index={1} style={styles.section}>
        <SectionHeader title={t('settings.appTitle')} variant="eyebrow" />
        <View>
          <ListRow
            title={t('settings.unitsLabel')}
            onPress={() => router.push('/settings-plan')}
            right={
              <View style={styles.valueChevronRow}>
                <ThemedText type="default" themeColor="textSecondary">
                  {unitsValueLabel}
                </ThemedText>
                <ChevronRight />
              </View>
            }
            divider
          />

          <ListRow
            title={t('settings.language')}
            onPress={() => setLanguageOpen((prev) => !prev)}
            divider={languageOpen || Platform.OS !== 'web'}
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
              exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
              <LanguagePicker
                value={i18n.language as LanguageCode}
                onChange={(code) => {
                  changeAppLanguage(code);
                  setLanguageOpen(false);
                }}
              />
            </Animated.View>
          ) : null}

          <View style={[styles.pillRow, styles.pillRowDivider, { borderBottomColor: theme.border }]}>
            <ThemedText type="default">{t('theme.title')}</ThemedText>
            <PillTabs options={THEME_OPTIONS} value={themePreference} onChange={setThemePreference} />
          </View>

          {Platform.OS !== 'web' ? (
            <ListRow
              title={t('settings.hapticsLabel')}
              onPress={() => setHapticsEnabled(!hapticsEnabled)}
              action={<Toggle value={hapticsEnabled} onValueChange={setHapticsEnabled} accessibilityLabel={t('settings.hapticsLabel')} />}
              divider
            />
          ) : null}

          <ListRow title={t('reminders.title')} onPress={() => router.push('/reminders')} right={<ChevronRight />} divider />
          <ListRow title={t('dataExport.settingsLink')} onPress={() => router.push('/export-data')} right={<ChevronRight />} divider />
          <ListRow title={t('water.title')} onPress={() => router.push('/settings-water')} right={<ChevronRight />} divider />
          <ListRow title={t('workouts.title')} onPress={() => router.push('/settings-activity')} right={<ChevronRight />} />
        </View>
      </EnterStagger>

      <EnterStagger index={2} style={styles.section}>
        <SectionHeader title={t('settings.accountTitle')} variant="eyebrow" />
        <View>
          <ListRow
            title={t('settings.linkAccountRowLabel')}
            onPress={() => router.push('/settings-account')}
            right={
              <View style={styles.valueChevronRow}>
                <ThemedText type="default" themeColor="textSecondary">
                  {isAnonymous ? t('settings.emailLabel') : session.user.email}
                </ThemedText>
                <ChevronRight />
              </View>
            }
          />
        </View>

        <View style={styles.dangerSection}>
          {signOutError ? (
            <ThemedText type="small" themeColor="danger">
              {signOutError}
            </ThemedText>
          ) : null}
          <DangerRow label={t('settings.signOut')} loading={signingOut} onPress={handleSignOutPress} divider />

          {deleteError ? (
            <Animated.View
              entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
              <ThemedText type="small" themeColor="danger">
                {deleteError}
              </ThemedText>
            </Animated.View>
          ) : null}
          <DangerRow label={t('settings.deleteAccountTitle')} loading={deleting} onPress={handleDeleteAccountPress} />
        </View>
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

function DangerRow({ label, loading, onPress, divider = false }: { label: string; loading: boolean; onPress: () => void; divider?: boolean }) {
  const theme = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: loading }}
      style={[styles.dangerRow, divider && { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
      <ThemedText type="default" themeColor="danger">
        {loading ? '...' : label}
      </ThemedText>
    </PressableScale>
  );
}

function ChevronRight() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} tintColor={theme.textSecondary} />;
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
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
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    minHeight: 48,
    paddingVertical: Spacing.two,
  },
  pillRowDivider: {
    borderBottomWidth: 1,
  },
  dangerRow: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  dangerSection: {
    gap: Spacing.two,
  },
});

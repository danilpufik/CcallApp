import { useIsMutating } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { LanguagePicker } from '@/components/form/language-picker';
import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { OptionList } from '@/components/onboarding/option-list';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { getActivityLevelOptions } from '@/features/onboarding/activity-levels';
import { useIsProfileSyncPending } from '@/features/profile/profile-mutations';
import { useProfile, useUpdateProfile } from '@/features/profile/use-profile';
import type { CalorieLimitShare } from '@/features/workouts/activity-settings';
import { setActivitySettings, useActivitySettings } from '@/features/workouts/activity-settings-store';
import { changeAppLanguage } from '@/i18n';
import type { LanguageCode } from '@/i18n/languages';
import { AppError } from '@/lib/app-error';
import { calculateCalorieTargets, type ActivityLevel } from '@/lib/calorieMath';
import { getEdgeFunctionErrorMessage } from '@/lib/edge-function-error';
import { useIsOnline } from '@/lib/network';
import { parseNonNegativeInt } from '@/lib/parsers';
import { supabase } from '@/lib/supabase';
import type { ThemePreference } from '@/lib/theme-preference';
import { setThemePreference, useThemePreference } from '@/lib/theme-store';
import { flOzToMl, kgToLb, lbToKg, mlToFlOz, type UnitsPreference } from '@/lib/units';
import { getDefaultWaterGoalMl } from '@/lib/water';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;
const MIN_TIMEFRAME_WEEKS = 1;
const MAX_TIMEFRAME_WEEKS = 104;

type Phase = 'form' | 'verify';

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { session, refreshProfile } = useAuth();
  const [phase, setPhase] = useState<Phase>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedSuccessfully, setLinkedSuccessfully] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const profileQuery = useProfile();
  const updateProfile = useUpdateProfile();
  const profile = profileQuery.data;
  const isOnline = useIsOnline();
  const isProfileSyncPending = useIsProfileSyncPending();
  const pendingMutationCount = useIsMutating();

  const [hasSyncedPlan, setHasSyncedPlan] = useState(false);
  const [planUnitsPreference, setPlanUnitsPreference] = useState<UnitsPreference>('metric');
  const [goalWeightKg, setGoalWeightKg] = useState<number | null>(null);
  const [goalWeightText, setGoalWeightText] = useState('');
  const [timeframeText, setTimeframeText] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planSaved, setPlanSaved] = useState(false);

  const themePreference = useThemePreference();
  const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: t('theme.system') },
    { value: 'light', label: t('theme.light') },
    { value: 'dark', label: t('theme.dark') },
  ];

  const [hasSyncedWaterGoal, setHasSyncedWaterGoal] = useState(false);
  const [waterGoalText, setWaterGoalText] = useState('');
  const [waterGoalError, setWaterGoalError] = useState<string | null>(null);
  const [waterGoalSaved, setWaterGoalSaved] = useState(false);
  const isWaterImperial = profile?.units_preference === 'imperial';

  // Same "adjust state during render, once" pattern as the plan form above.
  if (profile && !hasSyncedWaterGoal) {
    setHasSyncedWaterGoal(true);
    if (profile.water_goal_ml !== null && profile.water_goal_ml !== undefined) {
      setWaterGoalText(
        isWaterImperial
          ? String(Math.round(mlToFlOz(profile.water_goal_ml)))
          : String(profile.water_goal_ml)
      );
    }
  }

  const defaultWaterGoalMl = profile ? getDefaultWaterGoalMl(profile.weight_kg) : null;
  const waterGoalPlaceholder =
    defaultWaterGoalMl !== null
      ? isWaterImperial
        ? String(Math.round(mlToFlOz(defaultWaterGoalMl)))
        : String(defaultWaterGoalMl)
      : undefined;

  async function handleSaveWaterGoal() {
    setWaterGoalSaved(false);
    let waterGoalMl: number | null;
    if (waterGoalText.trim() === '') {
      waterGoalMl = null;
    } else {
      const parsed = parseNonNegativeInt(waterGoalText);
      const ml = parsed !== null ? (isWaterImperial ? Math.round(flOzToMl(parsed)) : parsed) : null;
      if (ml === null || ml < 500 || ml > 10000) {
        setWaterGoalError(t('settings.invalidWaterGoal'));
        return;
      }
      waterGoalMl = ml;
    }
    setWaterGoalError(null);
    if (!isOnline) {
      updateProfile.mutate({ water_goal_ml: waterGoalMl });
      setWaterGoalSaved(true);
      return;
    }
    try {
      await updateProfile.mutateAsync({ water_goal_ml: waterGoalMl });
      setWaterGoalSaved(true);
    } catch (e) {
      setWaterGoalError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  const UNITS_OPTIONS: { value: UnitsPreference; label: string }[] = [
    { value: 'metric', label: t('settings.unitsMetric') },
    { value: 'imperial', label: t('settings.unitsImperial') },
  ];

  const activitySettings = useActivitySettings();
  type OnOff = 'on' | 'off';
  const ACTIVITY_ON_OFF_OPTIONS: { value: OnOff; label: string }[] = [
    { value: 'on', label: t('reminders.enabledLabel') },
    { value: 'off', label: t('reminders.disabledLabel') },
  ];
  const ACTIVITY_SHARE_OPTIONS: { value: '0.5' | '1'; label: string }[] = [
    { value: '0.5', label: t('workouts.share50') },
    { value: '1', label: t('workouts.share100') },
  ];
  const activityLevelOptions = useMemo(() => getActivityLevelOptions(t), [t]);

  // Seed the plan form from the server once the profile has loaded, using the
  // same "adjust state during render" pattern as explore.tsx's weight field
  // (no Effect) — the `hasSyncedPlan` guard makes it fire exactly once.
  if (profile && !hasSyncedPlan) {
    setHasSyncedPlan(true);
    setPlanUnitsPreference(profile.units_preference);
    setGoalWeightKg(profile.goal_weight_kg);
    setGoalWeightText(
      profile.units_preference === 'imperial'
        ? kgToLb(profile.goal_weight_kg).toFixed(1)
        : String(profile.goal_weight_kg)
    );
    setTimeframeText(String(profile.timeframe_weeks));
    setActivityLevel(profile.activity_level);
  }

  function handleGoalWeightChange(text: string) {
    setPlanSaved(false);
    setGoalWeightText(text);
    const parsed = parseFloat(text.replace(',', '.'));
    if (!Number.isFinite(parsed)) {
      setGoalWeightKg(null);
      return;
    }
    setGoalWeightKg(planUnitsPreference === 'imperial' ? lbToKg(parsed) : parsed);
  }

  function handleTimeframeChange(text: string) {
    setPlanSaved(false);
    setTimeframeText(text);
  }

  function handleActivityLevelChange(next: ActivityLevel) {
    setPlanSaved(false);
    setActivityLevel(next);
  }

  function handlePlanUnitsChange(next: UnitsPreference) {
    setPlanSaved(false);
    setPlanUnitsPreference(next);
    if (goalWeightKg !== null) {
      setGoalWeightText(next === 'imperial' ? kgToLb(goalWeightKg).toFixed(1) : goalWeightKg.toFixed(1));
    }
  }

  const timeframeWeeks = parseInt(timeframeText, 10);
  const isGoalWeightValid =
    goalWeightKg !== null && goalWeightKg >= MIN_WEIGHT_KG && goalWeightKg <= MAX_WEIGHT_KG;
  const isTimeframeValid =
    Number.isInteger(timeframeWeeks) &&
    timeframeWeeks >= MIN_TIMEFRAME_WEEKS &&
    timeframeWeeks <= MAX_TIMEFRAME_WEEKS;
  const isPlanFormValid = isGoalWeightValid && isTimeframeValid && activityLevel !== null;

  const planPreview = useMemo(() => {
    if (!profile || !isPlanFormValid || goalWeightKg === null || activityLevel === null) {
      return null;
    }
    return calculateCalorieTargets({
      age: profile.age,
      sex: profile.sex,
      heightCm: profile.height_cm,
      weightKg: profile.weight_kg,
      goalWeightKg,
      timeframeWeeks,
      activityLevel,
    });
  }, [profile, isPlanFormValid, goalWeightKg, timeframeWeeks, activityLevel]);

  async function handleSavePlan() {
    if (!isPlanFormValid || goalWeightKg === null || activityLevel === null || planPreview === null) {
      return;
    }
    setPlanError(null);
    const patch = {
      goal_weight_kg: goalWeightKg,
      timeframe_weeks: timeframeWeeks,
      activity_level: activityLevel,
      units_preference: planUnitsPreference,
      daily_calorie_target: planPreview.dailyCalorieTarget,
      daily_protein_g: planPreview.dailyProteinG,
      daily_carbs_g: planPreview.dailyCarbsG,
      daily_fat_g: planPreview.dailyFatG,
    };
    if (!isOnline) {
      // Queued (see profile-mutations.ts): the optimistic update already
      // landed, and there's no server round-trip to wait for right now —
      // the "pending sync" badge below covers the rest.
      updateProfile.mutate(patch);
      setPlanSaved(true);
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      setPlanSaved(true);
    } catch (e) {
      setPlanError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  const isAnonymous = session?.user.is_anonymous === true;

  const isEmailValid = EMAIL_PATTERN.test(email);
  const isPasswordValid = password.length >= MIN_PASSWORD_LENGTH;
  const isCodeValid = /^\d{6}$/.test(code);
  const isFormValid = isEmailValid && isPasswordValid;
  const primaryDisabled = submitting || (phase === 'form' ? !isFormValid : !isCodeValid);

  async function handleSendCode() {
    if (!isFormValid) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ email });
      if (updateError) {
        throw updateError;
      }
      setPhase('verify');
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyCode() {
    if (!isCodeValid) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: 'email_change',
      });
      if (verifyError) {
        throw verifyError;
      }

      const { error: passwordError } = await supabase.auth.updateUser({ password });
      if (passwordError) {
        throw passwordError;
      }

      await refreshProfile();
      setLinkedSuccessfully(true);
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  async function performDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error: invokeError } = await supabase.functions.invoke('delete-account');
      if (invokeError) {
        throw invokeError;
      }
      await supabase.auth.signOut();
      // The auth guard in the root layout reacts to the cleared session on its own.
    } catch (e) {
      const rawMessage = await getEdgeFunctionErrorMessage(e);
      setDeleteError(rawMessage !== null ? getAuthErrorMessage(rawMessage, t) : t('common.genericError'));
    } finally {
      setDeleting(false);
    }
  }

  function handleDeleteAccountPress() {
    const message =
      pendingMutationCount > 0
        ? `${t('settings.deleteAccountConfirmMessage')} ${t('sync.unsyncedChangesWarning', { count: pendingMutationCount })}`
        : t('settings.deleteAccountConfirmMessage');
    Alert.alert(t('settings.deleteAccountConfirmTitle'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: performDeleteAccount },
    ]);
  }

  function handleSignOutPress() {
    if (isAnonymous) {
      const message =
        pendingMutationCount > 0
          ? `${t('settings.signOutConfirmMessage')} ${t('sync.unsyncedChangesWarning', { count: pendingMutationCount })}`
          : t('settings.signOutConfirmMessage');
      Alert.alert(t('settings.signOutConfirmTitle'), message, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('settings.signOut'), style: 'destructive', onPress: () => supabase.auth.signOut() },
      ]);
      return;
    }
    // Clearing the cache on SIGNED_OUT (see auth-context.tsx) would also
    // drop any not-yet-synced change, so a signed-in user who normally
    // signs out without confirmation still gets asked when that's at stake.
    if (pendingMutationCount > 0) {
      Alert.alert(
        t('settings.signOutConfirmTitle'),
        t('sync.unsyncedChangesWarning', { count: pendingMutationCount }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('settings.signOut'), style: 'destructive', onPress: () => supabase.auth.signOut() },
        ]
      );
      return;
    }
    supabase.auth.signOut();
  }

  if (!session) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        {isAnonymous ? (
          linkedSuccessfully ? (
            <ThemedView type="backgroundElement" style={styles.successCard}>
              <ThemedText type="smallBold">{t('settings.linkedTitle')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('settings.linkedSubtitle')}
              </ThemedText>
            </ThemedView>
          ) : (
            <>
              <ThemedText type="subtitle">{t('settings.linkAccountTitle')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('settings.linkAccountSubtitle')}
              </ThemedText>

              {phase === 'form' ? (
                <>
                  <AuthField
                    label={t('settings.emailLabel')}
                    value={email}
                    onChangeText={setEmail}
                    placeholder={t('settings.emailPlaceholder')}
                    keyboardType="email-address"
                    error={email.length > 0 && !isEmailValid ? t('settings.invalidEmail') : undefined}
                  />
                  <AuthField
                    label={t('settings.passwordLabel')}
                    value={password}
                    onChangeText={setPassword}
                    placeholder={t('settings.passwordPlaceholder')}
                    secureTextEntry
                    error={
                      password.length > 0 && !isPasswordValid
                        ? t('settings.minPasswordLength', { min: MIN_PASSWORD_LENGTH })
                        : undefined
                    }
                  />
                </>
              ) : (
                <>
                  <ThemedText type="small">{t('settings.codeSentMessage', { email })}</ThemedText>
                  <AuthField
                    label={t('settings.codeLabel')}
                    value={code}
                    onChangeText={setCode}
                    placeholder={t('settings.codePlaceholder')}
                    keyboardType="number-pad"
                  />
                </>
              )}

              {error ? (
                <ThemedText type="small" style={styles.error}>
                  {error}
                </ThemedText>
              ) : null}

              <Pressable
                onPress={phase === 'form' ? handleSendCode : handleVerifyCode}
                disabled={primaryDisabled}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView type="backgroundSelected" style={[styles.button, primaryDisabled && styles.disabled]}>
                  <ThemedText type="smallBold">
                    {submitting ? '...' : phase === 'form' ? t('settings.sendCode') : t('settings.confirm')}
                  </ThemedText>
                </ThemedView>
              </Pressable>
            </>
          )
        ) : (
          <View style={styles.field}>
            <ThemedText type="subtitle">{t('settings.accountTitle')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {session.user.email}
            </ThemedText>
          </View>
        )}

        <View style={styles.languageSection}>
          <ThemedText type="subtitle">{t('settings.language')}</ThemedText>
          <LanguagePicker
            value={i18n.language as LanguageCode}
            onChange={(code) => {
              changeAppLanguage(code);
            }}
          />
        </View>

        <View style={styles.languageSection}>
          <ThemedText type="subtitle">{t('theme.title')}</ThemedText>
          <SegmentedControl options={THEME_OPTIONS} value={themePreference} onChange={setThemePreference} />
        </View>

        <View style={styles.planSection}>
          <ThemedText type="subtitle">{t('settings.planTitle')}</ThemedText>

          {profileQuery.isLoading ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('common.loading')}
            </ThemedText>
          ) : profileQuery.fetchStatus === 'paused' && profile === undefined ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('offline.noCachedData')}
            </ThemedText>
          ) : profile ? (
            <>
              <View style={styles.field}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('settings.unitsLabel')}
                </ThemedText>
                <SegmentedControl options={UNITS_OPTIONS} value={planUnitsPreference} onChange={handlePlanUnitsChange} />
              </View>

              <NumberField
                label={t('settings.goalWeightLabel')}
                value={goalWeightText}
                onChangeText={handleGoalWeightChange}
                placeholder={planUnitsPreference === 'imperial' ? '154' : '70'}
                suffix={planUnitsPreference === 'imperial' ? 'lb' : t('common.kg')}
                error={goalWeightText.length > 0 && !isGoalWeightValid ? t('settings.invalidWeight') : undefined}
              />

              <NumberField
                label={t('settings.timeframeLabel')}
                value={timeframeText}
                onChangeText={handleTimeframeChange}
                placeholder="12"
                suffix={t('settings.weeksSuffix')}
                keyboardType="number-pad"
                error={
                  timeframeText.length > 0 && !isTimeframeValid
                    ? t('settings.invalidTimeframe', { min: MIN_TIMEFRAME_WEEKS, max: MAX_TIMEFRAME_WEEKS })
                    : undefined
                }
              />

              <View style={styles.field}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('settings.activityLevelLabel')}
                </ThemedText>
                <OptionList options={activityLevelOptions} value={activityLevel} onChange={handleActivityLevelChange} />
              </View>

              {planPreview ? (
                <ThemedView type="backgroundElement" style={styles.summaryCard}>
                  <SummaryRow
                    label={t('settings.dailyCalorieTarget')}
                    value={`${planPreview.dailyCalorieTarget} ${t('common.kcal')}`}
                  />
                  <SummaryRow label={t('settings.protein')} value={`${planPreview.dailyProteinG} ${t('common.grams')}`} />
                  <SummaryRow label={t('settings.carbs')} value={`${planPreview.dailyCarbsG} ${t('common.grams')}`} />
                  <SummaryRow label={t('settings.fat')} value={`${planPreview.dailyFatG} ${t('common.grams')}`} />
                  <SummaryRow
                    label={t('settings.expectedPace')}
                    value={`${planPreview.paceKgPerWeek.toFixed(2)} ${t('settings.kgPerWeek')}`}
                  />
                </ThemedView>
              ) : null}

              {planPreview && planPreview.warnings.length > 0 ? (
                <ThemedView type="backgroundSelected" style={styles.warningsCard}>
                  <ThemedText type="smallBold">{t('settings.attentionTitle')}</ThemedText>
                  {planPreview.warnings.map((warning) => (
                    <ThemedText key={warning.key} type="small">
                      {t(warning.key, warning.params)}
                    </ThemedText>
                  ))}
                </ThemedView>
              ) : null}

              {planError ? (
                <ThemedText type="small" style={styles.error}>
                  {planError}
                </ThemedText>
              ) : null}

              {planSaved ? (
                <ThemedText type="small" style={styles.success}>
                  {t('settings.saved')}
                  {isProfileSyncPending ? ` · ${t('sync.pendingBadge')}` : ''}
                </ThemedText>
              ) : null}

              <Pressable
                onPress={handleSavePlan}
                disabled={!isPlanFormValid || updateProfile.isPending}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView
                  type={isPlanFormValid ? 'backgroundSelected' : 'backgroundElement'}
                  style={[styles.button, (!isPlanFormValid || updateProfile.isPending) && styles.disabled]}>
                  <ThemedText type="smallBold">{updateProfile.isPending ? '...' : t('settings.saveChanges')}</ThemedText>
                </ThemedView>
              </Pressable>
            </>
          ) : null}
        </View>

        {profile ? (
          <View style={styles.planSection}>
            <ThemedText type="subtitle">{t('water.title')}</ThemedText>

            <NumberField
              label={t('water.dailyGoalLabel')}
              value={waterGoalText}
              onChangeText={(text) => {
                setWaterGoalSaved(false);
                setWaterGoalText(text);
              }}
              placeholder={waterGoalPlaceholder}
              suffix={isWaterImperial ? 'fl oz' : t('common.ml')}
              keyboardType="number-pad"
              error={waterGoalError ?? undefined}
            />
            <ThemedText type="small" themeColor="textSecondary">
              {t('water.autoGoalHint')}
            </ThemedText>

            {waterGoalSaved ? (
              <ThemedText type="small" style={styles.success}>
                {t('settings.saved')}
                {isProfileSyncPending ? ` · ${t('sync.pendingBadge')}` : ''}
              </ThemedText>
            ) : null}

            <Pressable
              onPress={handleSaveWaterGoal}
              disabled={updateProfile.isPending}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedView
                type="backgroundSelected"
                style={[styles.button, updateProfile.isPending && styles.disabled]}>
                <ThemedText type="smallBold">{updateProfile.isPending ? '...' : t('settings.saveChanges')}</ThemedText>
              </ThemedView>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.planSection}>
          <ThemedText type="subtitle">{t('workouts.title')}</ThemedText>
          <View style={styles.field}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('workouts.addBurnedToLimitLabel')}
            </ThemedText>
            <SegmentedControl
              options={ACTIVITY_ON_OFF_OPTIONS}
              value={activitySettings.addBurnedToLimit ? 'on' : 'off'}
              onChange={(value) => setActivitySettings({ ...activitySettings, addBurnedToLimit: value === 'on' })}
            />
          </View>
          {activitySettings.addBurnedToLimit ? (
            <View style={styles.field}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('workouts.shareLabel')}
              </ThemedText>
              <SegmentedControl
                options={ACTIVITY_SHARE_OPTIONS}
                value={String(activitySettings.limitShare) as '0.5' | '1'}
                onChange={(value) =>
                  setActivitySettings({ ...activitySettings, limitShare: (value === '1' ? 1 : 0.5) as CalorieLimitShare })
                }
              />
            </View>
          ) : null}
          <ThemedText type="small" themeColor="textSecondary">
            {t('workouts.addBurnedHint')}
          </ThemedText>
        </View>

        <Pressable
          onPress={() => router.push('/reminders')}
          style={({ pressed }) => [styles.remindersLinkWrapper, pressed && styles.pressed]}>
          <ThemedView type="backgroundElement" style={styles.remindersLinkRow}>
            <ThemedText type="smallBold">{t('reminders.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              →
            </ThemedText>
          </ThemedView>
        </Pressable>

        <Pressable
          onPress={() => router.push('/recipes')}
          style={({ pressed }) => [styles.remindersLinkWrapper, pressed && styles.pressed]}>
          <ThemedView type="backgroundElement" style={styles.remindersLinkRow}>
            <ThemedText type="smallBold">{t('recipes.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              →
            </ThemedText>
          </ThemedView>
        </Pressable>

        <Pressable
          onPress={() => router.push('/meal-plan')}
          style={({ pressed }) => [styles.remindersLinkWrapper, pressed && styles.pressed]}>
          <ThemedView type="backgroundElement" style={styles.remindersLinkRow}>
            <ThemedText type="smallBold">{t('mealPlan.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              →
            </ThemedText>
          </ThemedView>
        </Pressable>

        <Pressable onPress={handleSignOutPress} style={({ pressed }) => [styles.signOutWrapper, pressed && styles.pressed]}>
          <ThemedView type="backgroundElement" style={styles.button}>
            <ThemedText type="smallBold">{t('settings.signOut')}</ThemedText>
          </ThemedView>
        </Pressable>

        <View style={styles.dangerZone}>
          <ThemedText type="smallBold">{t('settings.deleteAccountTitle')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('settings.deleteAccountDescription')}
          </ThemedText>

          {deleteError ? (
            <ThemedText type="small" style={styles.error}>
              {deleteError}
            </ThemedText>
          ) : null}

          <Pressable
            onPress={handleDeleteAccountPress}
            disabled={deleting}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView
              lightColor="#E5484D"
              darkColor="#E5484D"
              style={[styles.button, deleting && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.deleteButtonText}>
                {deleting ? '...' : t('settings.deleteAccountTitle')}
              </ThemedText>
            </ThemedView>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  successCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  error: {
    color: '#E5484D',
  },
  success: {
    color: '#30A46C',
  },
  languageSection: {
    gap: Spacing.two,
    paddingTop: Spacing.five,
  },
  planSection: {
    gap: Spacing.four,
    paddingTop: Spacing.five,
  },
  summaryCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  warningsCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  button: {
    alignSelf: 'stretch',
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
  remindersLinkWrapper: {
    paddingTop: Spacing.five,
  },
  remindersLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  signOutWrapper: {
    paddingTop: Spacing.three,
  },
  dangerZone: {
    gap: Spacing.two,
    paddingTop: Spacing.five,
  },
  deleteButtonText: {
    color: '#ffffff',
  },
});

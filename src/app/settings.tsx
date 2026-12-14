import { useIsMutating } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LinkAccountForm } from '@/components/auth/link-account-form';
import { LanguagePicker } from '@/components/form/language-picker';
import { NumberField } from '@/components/form/number-field';
import { SegmentedControl } from '@/components/form/segmented-control';
import { OptionList } from '@/components/onboarding/option-list';
import { PlanSummary } from '@/components/plan/plan-summary';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, CenteredColumn, DashedNote, ListRow, SectionHeader, Toggle, useConfirmDialog } from '@/components/ui';
import { Duration } from '@/constants/motion';
import { Layout, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { deleteAccountConfirm, signOutConfirm } from '@/features/auth/confirm-messages';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { useCsvExport } from '@/features/export/use-csv-export';
import { macroKcalMismatch, parseMacroTarget } from '@/features/profile/macro-targets';
import { getActivityLevelOptions } from '@/features/onboarding/activity-levels';
import { useIsProfileSyncPending } from '@/features/profile/profile-mutations';
import { useProfile, useUpdateProfile } from '@/features/profile/use-profile';
import type { CalorieLimitShare } from '@/features/workouts/activity-settings';
import { setActivitySettings, useActivitySettings } from '@/features/workouts/activity-settings-store';
import { useTheme } from '@/hooks/use-theme';
import { changeAppLanguage } from '@/i18n';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/i18n/languages';
import { AppError } from '@/lib/app-error';
import { calculateCalorieTargets, type ActivityLevel } from '@/lib/calorieMath';
import { getEdgeFunctionErrorMessage } from '@/lib/edge-function-error';
import { haptic } from '@/lib/haptics';
import { setHapticsEnabled, useHapticsEnabled } from '@/lib/haptics-store';
import { useIsOnline } from '@/lib/network';
import { parseNonNegativeInt } from '@/lib/parsers';
import { supabase } from '@/lib/supabase';
import type { ThemePreference } from '@/lib/theme-preference';
import { setThemePreference, useThemePreference } from '@/lib/theme-store';
import { flOzToMl, kgToLb, lbToKg, mlToFlOz, type UnitsPreference } from '@/lib/units';
import { getDefaultWaterGoalMl } from '@/lib/water';

const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;
const MIN_TIMEFRAME_WEEKS = 1;
const MAX_TIMEFRAME_WEEKS = 104;

export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { session } = useAuth();
  const [linkedSuccessfully, setLinkedSuccessfully] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const {
    exportingFood,
    exportingWeight,
    exportingMeasurements,
    error: exportError,
    exportFoodLogs,
    exportWeightLogs,
    exportMeasurements,
  } = useCsvExport();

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
  const hapticsEnabled = useHapticsEnabled();
  const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: t('theme.system') },
    { value: 'light', label: t('theme.light') },
    { value: 'dark', label: t('theme.dark') },
  ];
  const currentLanguage = SUPPORTED_LANGUAGES.find((lang) => lang.code === i18n.language);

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

  const [hasSyncedMacroTargets, setHasSyncedMacroTargets] = useState(false);
  const [proteinTargetText, setProteinTargetText] = useState('');
  const [carbsTargetText, setCarbsTargetText] = useState('');
  const [fatTargetText, setFatTargetText] = useState('');
  const [macroTargetsError, setMacroTargetsError] = useState<string | null>(null);
  const [macroTargetsSaved, setMacroTargetsSaved] = useState(false);

  // Same "adjust state during render, once" pattern as the water goal field above.
  if (profile && !hasSyncedMacroTargets) {
    setHasSyncedMacroTargets(true);
    setProteinTargetText(profile.protein_target_g != null ? String(profile.protein_target_g) : '');
    setCarbsTargetText(profile.carbs_target_g != null ? String(profile.carbs_target_g) : '');
    setFatTargetText(profile.fat_target_g != null ? String(profile.fat_target_g) : '');
  }

  const proteinTargetParsed = parseMacroTarget(proteinTargetText);
  const carbsTargetParsed = parseMacroTarget(carbsTargetText);
  const fatTargetParsed = parseMacroTarget(fatTargetText);
  const isMacroTargetsFormValid = proteinTargetParsed.ok && carbsTargetParsed.ok && fatTargetParsed.ok;
  const macroTargetsMismatchPercent =
    profile && isMacroTargetsFormValid && proteinTargetParsed.ok && carbsTargetParsed.ok && fatTargetParsed.ok
      ? macroKcalMismatch(
          {
            proteinG: proteinTargetParsed.value ?? profile.daily_protein_g,
            carbsG: carbsTargetParsed.value ?? profile.daily_carbs_g,
            fatG: fatTargetParsed.value ?? profile.daily_fat_g,
          },
          profile.daily_calorie_target
        )
      : 0;

  async function handleSaveMacroTargets() {
    setMacroTargetsSaved(false);
    if (!proteinTargetParsed.ok || !carbsTargetParsed.ok || !fatTargetParsed.ok) {
      setMacroTargetsError(t('settings.invalidMacroTarget'));
      return;
    }
    setMacroTargetsError(null);
    const patch = {
      protein_target_g: proteinTargetParsed.value,
      carbs_target_g: carbsTargetParsed.value,
      fat_target_g: fatTargetParsed.value,
    };
    if (!isOnline) {
      updateProfile.mutate(patch);
      haptic.success();
      setMacroTargetsSaved(true);
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      haptic.success();
      setMacroTargetsSaved(true);
    } catch (e) {
      setMacroTargetsError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  async function handleResetMacroTargetsToAuto() {
    setMacroTargetsSaved(false);
    setMacroTargetsError(null);
    setProteinTargetText('');
    setCarbsTargetText('');
    setFatTargetText('');
    const patch = { protein_target_g: null, carbs_target_g: null, fat_target_g: null };
    if (!isOnline) {
      updateProfile.mutate(patch);
      haptic.success();
      setMacroTargetsSaved(true);
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      haptic.success();
      setMacroTargetsSaved(true);
    } catch (e) {
      setMacroTargetsError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  const defaultWaterGoalMl = profile ? getDefaultWaterGoalMl(profile.weight_kg) : null;
  const defaultWaterGoalText =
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
      haptic.success();
      setWaterGoalSaved(true);
      return;
    }
    try {
      await updateProfile.mutateAsync({ water_goal_ml: waterGoalMl });
      haptic.success();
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
      haptic.success();
      setPlanSaved(true);
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      haptic.success();
      setPlanSaved(true);
    } catch (e) {
      setPlanError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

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

  return (
    <SafeAreaView style={styles.safeArea}>
      <CenteredColumn>
      <ScrollView contentContainerStyle={styles.content} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        {isAnonymous ? (
          linkedSuccessfully ? (
            <Card padded="large" style={styles.cardGap}>
              <ThemedText type="smallBold">{t('settings.linkedTitle')}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {t('settings.linkedSubtitle')}
              </ThemedText>
            </Card>
          ) : (
            <View style={styles.section}>
              <SectionHeader title={t('settings.linkAccountTitle')} />
              <ThemedText type="caption" themeColor="textSecondary">
                {t('settings.linkAccountSubtitle')}
              </ThemedText>
              <Card padded="large">
                <LinkAccountForm onLinked={() => setLinkedSuccessfully(true)} />
              </Card>
            </View>
          )
        ) : (
          <Card padded="large" style={styles.cardGap}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('settings.accountTitle')}
            </ThemedText>
            <ThemedText type="default">{session.user.email}</ThemedText>
          </Card>
        )}

        <Card padded="large" style={styles.cardGap}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('theme.title')}
          </ThemedText>
          <SegmentedControl options={THEME_OPTIONS} value={themePreference} onChange={setThemePreference} />

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <ListRow
            title={t('settings.language')}
            onPress={() => setLanguageOpen((prev) => !prev)}
            right={
              <View style={styles.languageRight}>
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

          {Platform.OS !== 'web' ? (
            <>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.row}>
                <ThemedText type="default" style={styles.rowLabel}>
                  {t('settings.hapticsLabel')}
                </ThemedText>
                <Toggle value={hapticsEnabled} onValueChange={setHapticsEnabled} accessibilityLabel={t('settings.hapticsLabel')} />
              </View>
            </>
          ) : null}
        </Card>

        <View style={styles.section}>
          <SectionHeader title={t('settings.planTitle')} />

          {profileQuery.isLoading ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('common.loading')}
            </ThemedText>
          ) : profileQuery.fetchStatus === 'paused' && profile === undefined ? (
            <DashedNote label={t('offline.noCachedData')} />
          ) : profile ? (
            <>
              <Card padded="large" style={styles.cardGapLarge}>
                <View style={styles.field}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {t('settings.unitsLabel')}
                  </ThemedText>
                  <SegmentedControl options={UNITS_OPTIONS} value={planUnitsPreference} onChange={handlePlanUnitsChange} />
                </View>

                <NumberField
                  label={t('settings.goalWeightLabel')}
                  value={goalWeightText}
                  onChangeText={handleGoalWeightChange}
                  suffix={planUnitsPreference === 'imperial' ? 'lb' : t('common.kg')}
                  error={goalWeightText.length > 0 && !isGoalWeightValid ? t('settings.invalidWeight') : undefined}
                />

                <NumberField
                  label={t('settings.timeframeLabel')}
                  value={timeframeText}
                  onChangeText={handleTimeframeChange}
                  suffix={t('settings.weeksSuffix')}
                  keyboardType="number-pad"
                  error={
                    timeframeText.length > 0 && !isTimeframeValid
                      ? t('settings.invalidTimeframe', { min: MIN_TIMEFRAME_WEEKS, max: MAX_TIMEFRAME_WEEKS })
                      : undefined
                  }
                />

                <View style={styles.field}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {t('settings.activityLevelLabel')}
                  </ThemedText>
                  <OptionList options={activityLevelOptions} value={activityLevel} onChange={handleActivityLevelChange} />
                </View>
              </Card>

              {planPreview ? <PlanSummary result={planPreview} language={i18n.language} /> : null}

              {planError ? (
                <Animated.View
                  entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                  exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                  <ThemedText type="small" themeColor="danger">
                    {planError}
                  </ThemedText>
                </Animated.View>
              ) : null}

              {planSaved ? (
                <Animated.View
                  entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                  exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                  <ThemedText type="small" themeColor="primary">
                    {t('settings.saved')}
                    {isProfileSyncPending ? ` · ${t('sync.pendingBadge')}` : ''}
                  </ThemedText>
                </Animated.View>
              ) : null}

              <Button variant="primary" fullWidth loading={updateProfile.isPending} disabled={!isPlanFormValid} onPress={handleSavePlan}>
                {t('settings.saveChanges')}
              </Button>
            </>
          ) : null}
        </View>

        {profile ? (
          <View style={styles.section}>
            <SectionHeader title={t('settings.macroTargetsTitle')} />
            <Card padded="large" style={styles.cardGap}>
              <NumberField
                label={t('settings.protein')}
                value={proteinTargetText}
                onChangeText={(text) => {
                  setMacroTargetsSaved(false);
                  setProteinTargetText(text);
                }}
                suffix={t('common.grams')}
                keyboardType="decimal-pad"
                error={!proteinTargetParsed.ok ? t('settings.invalidMacroTarget') : undefined}
              />
              <ThemedText type="caption" themeColor="textSecondary">
                {t('settings.macroTargetAutoHint', { value: profile.daily_protein_g, unit: t('common.grams') })}
              </ThemedText>

              <NumberField
                label={t('settings.carbs')}
                value={carbsTargetText}
                onChangeText={(text) => {
                  setMacroTargetsSaved(false);
                  setCarbsTargetText(text);
                }}
                suffix={t('common.grams')}
                keyboardType="decimal-pad"
                error={!carbsTargetParsed.ok ? t('settings.invalidMacroTarget') : undefined}
              />
              <ThemedText type="caption" themeColor="textSecondary">
                {t('settings.macroTargetAutoHint', { value: profile.daily_carbs_g, unit: t('common.grams') })}
              </ThemedText>

              <NumberField
                label={t('settings.fat')}
                value={fatTargetText}
                onChangeText={(text) => {
                  setMacroTargetsSaved(false);
                  setFatTargetText(text);
                }}
                suffix={t('common.grams')}
                keyboardType="decimal-pad"
                error={!fatTargetParsed.ok ? t('settings.invalidMacroTarget') : undefined}
              />
              <ThemedText type="caption" themeColor="textSecondary">
                {t('settings.macroTargetAutoHint', { value: profile.daily_fat_g, unit: t('common.grams') })}
              </ThemedText>

              {isMacroTargetsFormValid && Math.abs(macroTargetsMismatchPercent) > 10 ? (
                <ThemedText type="caption" themeColor="danger">
                  {t('settings.macroTargetsMismatchWarning', { percent: Math.round(Math.abs(macroTargetsMismatchPercent)) })}
                </ThemedText>
              ) : null}

              {macroTargetsError ? (
                <Animated.View
                  entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                  exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                  <ThemedText type="small" themeColor="danger">
                    {macroTargetsError}
                  </ThemedText>
                </Animated.View>
              ) : null}

              {macroTargetsSaved ? (
                <Animated.View
                  entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                  exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                  <ThemedText type="small" themeColor="primary">
                    {t('settings.saved')}
                    {isProfileSyncPending ? ` · ${t('sync.pendingBadge')}` : ''}
                  </ThemedText>
                </Animated.View>
              ) : null}

              <Button variant="primary" fullWidth loading={updateProfile.isPending} disabled={!isMacroTargetsFormValid} onPress={handleSaveMacroTargets}>
                {t('settings.saveChanges')}
              </Button>
              <Button variant="secondary" fullWidth onPress={handleResetMacroTargetsToAuto}>
                {t('settings.resetMacroTargetsToAuto')}
              </Button>
            </Card>
          </View>
        ) : null}

        {profile ? (
          <View style={styles.section}>
            <SectionHeader title={t('water.title')} />
            <Card padded="large" style={styles.cardGap}>
              <NumberField
                label={t('water.dailyGoalLabel')}
                value={waterGoalText}
                onChangeText={(text) => {
                  setWaterGoalSaved(false);
                  setWaterGoalText(text);
                }}
                suffix={isWaterImperial ? 'fl oz' : t('common.ml')}
                keyboardType="number-pad"
                error={waterGoalError ?? undefined}
              />
              <ThemedText type="caption" themeColor="textSecondary">
                {defaultWaterGoalText !== undefined
                  ? t('water.autoGoalHintValue', { value: defaultWaterGoalText, unit: isWaterImperial ? 'fl oz' : t('common.ml') })
                  : t('water.autoGoalHint')}
              </ThemedText>

              {waterGoalSaved ? (
                <Animated.View
                  entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
                  exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
                  <ThemedText type="small" themeColor="primary">
                    {t('settings.saved')}
                    {isProfileSyncPending ? ` · ${t('sync.pendingBadge')}` : ''}
                  </ThemedText>
                </Animated.View>
              ) : null}

              <Button variant="primary" fullWidth loading={updateProfile.isPending} onPress={handleSaveWaterGoal}>
                {t('settings.saveChanges')}
              </Button>
            </Card>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title={t('workouts.title')} />
          <Card padded="large" style={styles.cardGap}>
            <View style={styles.row}>
              <ThemedText type="default" style={styles.rowLabel}>
                {t('workouts.addBurnedToLimitLabel')}
              </ThemedText>
              <Toggle
                value={activitySettings.addBurnedToLimit}
                accessibilityLabel={t('workouts.addBurnedToLimitLabel')}
                onValueChange={(value) => setActivitySettings({ ...activitySettings, addBurnedToLimit: value })}
              />
            </View>
            {activitySettings.addBurnedToLimit ? (
              <View style={styles.field}>
                <ThemedText type="caption" themeColor="textSecondary">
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
            <ThemedText type="caption" themeColor="textSecondary">
              {t('workouts.addBurnedHint')}
            </ThemedText>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionHeader title={t('settings.dataTitle')} />
          <Card padded={false}>
            <ListRow
              title={t('settings.exportFoodCsv')}
              divider
              style={styles.row2}
              onPress={exportingFood || exportingWeight || exportingMeasurements ? undefined : exportFoodLogs}
              right={exportingFood ? <ThemedText type="caption" themeColor="textSecondary">{t('common.loading')}</ThemedText> : <ExportIcon />}
            />
            <ListRow
              title={t('settings.exportWeightCsv')}
              divider
              style={styles.row2}
              onPress={exportingFood || exportingWeight || exportingMeasurements ? undefined : exportWeightLogs}
              right={exportingWeight ? <ThemedText type="caption" themeColor="textSecondary">{t('common.loading')}</ThemedText> : <ExportIcon />}
            />
            <ListRow
              title={t('settings.exportMeasurementsCsv')}
              style={styles.row2}
              onPress={exportingFood || exportingWeight || exportingMeasurements ? undefined : exportMeasurements}
              right={exportingMeasurements ? <ThemedText type="caption" themeColor="textSecondary">{t('common.loading')}</ThemedText> : <ExportIcon />}
            />
          </Card>
          {exportError ? (
            <ThemedText type="small" themeColor="danger">
              {t(exportError.i18nKey)}
            </ThemedText>
          ) : null}
        </View>

        <View style={styles.signOutSection}>
          {signOutError ? (
            <ThemedText type="small" themeColor="danger">
              {signOutError}
            </ThemedText>
          ) : null}
          <Button variant="secondary" fullWidth loading={signingOut} onPress={handleSignOutPress}>
            {t('settings.signOut')}
          </Button>
        </View>

        <Card style={styles.cardGap}>
          <ThemedText type="smallBold">{t('settings.deleteAccountTitle')}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {t('settings.deleteAccountDescription')}
          </ThemedText>

          {deleteError ? (
            <Animated.View
              entering={FadeIn.duration(Duration.fast).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(Duration.fast).reduceMotion(ReduceMotion.System)}>
              <ThemedText type="small" themeColor="danger">
                {deleteError}
              </ThemedText>
            </Animated.View>
          ) : null}

          <Button variant="danger" fullWidth loading={deleting} onPress={handleDeleteAccountPress}>
            {t('settings.deleteAccountTitle')}
          </Button>
        </Card>
      </ScrollView>
      </CenteredColumn>
    </SafeAreaView>
  );
}

function ExportIcon() {
  const theme = useTheme();
  return <SymbolView name={{ ios: 'square.and.arrow.up', android: 'ios_share', web: 'ios_share' }} size={18} tintColor={theme.textSecondary} />;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap + Spacing.two,
  },
  section: {
    gap: Spacing.two,
  },
  field: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  rowLabel: {
    flex: 1,
  },
  row2: {
    paddingHorizontal: Layout.cardPadding,
  },
  cardGap: {
    gap: Spacing.three,
  },
  cardGapLarge: {
    gap: Spacing.four,
  },
  divider: {
    height: 1,
  },
  languageRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  signOutSection: {
    gap: Spacing.two,
  },
});

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, FormScreen, ScreenHeader, StableReveal } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { macroKcalMismatch, parseMacroTarget } from '@/features/profile/macro-targets';
import { useProfile, useUpdateProfile } from '@/features/profile/use-profile';
import { AppError } from '@/lib/app-error';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';

/** Protein/carbs/fat overrides — moved as-is from the old single-screen
 * `settings.tsx`, now its own push screen reached from the "Цілі по
 * макросах" row on the main Settings screen. */
export default function SettingsMacrosScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();
  const updateProfile = useUpdateProfile();
  const profile = profileQuery.data;
  const isOnline = useIsOnline();

  const [hasSyncedMacroTargets, setHasSyncedMacroTargets] = useState(false);
  const [proteinTargetText, setProteinTargetText] = useState('');
  const [carbsTargetText, setCarbsTargetText] = useState('');
  const [fatTargetText, setFatTargetText] = useState('');
  const [macroTargetsError, setMacroTargetsError] = useState<string | null>(null);

  // Same "adjust state during render, once" pattern as the plan form.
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
      goBackOr(router);
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      haptic.success();
      goBackOr(router);
    } catch (e) {
      setMacroTargetsError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  async function handleResetMacroTargetsToAuto() {
    setMacroTargetsError(null);
    setProteinTargetText('');
    setCarbsTargetText('');
    setFatTargetText('');
    const patch = { protein_target_g: null, carbs_target_g: null, fat_target_g: null };
    if (!isOnline) {
      updateProfile.mutate(patch);
      haptic.success();
      goBackOr(router);
      return;
    }
    try {
      await updateProfile.mutateAsync(patch);
      haptic.success();
      goBackOr(router);
    } catch (e) {
      setMacroTargetsError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  return (
    <FormScreen
      header={<ScreenHeader title={t('settings.macroTargetsTitle')} onBack={() => goBackOr(router)} />}
      footer={
        profile ? (
          <View style={styles.footerButtons}>
            <Button variant="primary" fullWidth loading={updateProfile.isPending} disabled={!isMacroTargetsFormValid} onPress={handleSaveMacroTargets}>
              {t('settings.saveChanges')}
            </Button>
            <Button variant="secondary" fullWidth onPress={handleResetMacroTargetsToAuto}>
              {t('settings.resetMacroTargetsToAuto')}
            </Button>
          </View>
        ) : undefined
      }>
      {profile ? (
        <View style={styles.cardGap}>
          <NumberField
            label={t('settings.protein')}
            value={proteinTargetText}
            onChangeText={setProteinTargetText}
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
            onChangeText={setCarbsTargetText}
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
            onChangeText={setFatTargetText}
            suffix={t('common.grams')}
            keyboardType="decimal-pad"
            error={!fatTargetParsed.ok ? t('settings.invalidMacroTarget') : undefined}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            {t('settings.macroTargetAutoHint', { value: profile.daily_fat_g, unit: t('common.grams') })}
          </ThemedText>

          <StableReveal visible={isMacroTargetsFormValid && Math.abs(macroTargetsMismatchPercent) > 10}>
            <ThemedText type="caption" themeColor="danger">
              {t('settings.macroTargetsMismatchWarning', { percent: Math.round(Math.abs(macroTargetsMismatchPercent)) })}
            </ThemedText>
          </StableReveal>

          {macroTargetsError ? (
            <ThemedText type="small" themeColor="danger">
              {macroTargetsError}
            </ThemedText>
          ) : null}
        </View>
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  cardGap: {
    gap: Spacing.three,
  },
  footerButtons: {
    gap: Spacing.two,
  },
});

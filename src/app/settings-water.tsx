import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { NumberField } from '@/components/form/number-field';
import { ThemedText } from '@/components/themed-text';
import { Button, FormScreen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useProfile, useUpdateProfile } from '@/features/profile/use-profile';
import { AppError } from '@/lib/app-error';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/navigation';
import { useIsOnline } from '@/lib/network';
import { parseNonNegativeInt } from '@/lib/parsers';
import { flOzToMl, mlToFlOz } from '@/lib/units';
import { getDefaultWaterGoalMl } from '@/lib/water';

/** The daily water-goal override — moved as-is from the old single-screen
 * `settings.tsx`, now its own push screen reached from the "Ціль води" row
 * in "ЗАСТОСУНОК" on the main Settings screen (not on the D10 mockup
 * itself, which has no water section at all). */
export default function SettingsWaterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profileQuery = useProfile();
  const updateProfile = useUpdateProfile();
  const profile = profileQuery.data;
  const isOnline = useIsOnline();
  const isWaterImperial = profile?.units_preference === 'imperial';

  const [hasSyncedWaterGoal, setHasSyncedWaterGoal] = useState(false);
  const [waterGoalText, setWaterGoalText] = useState('');
  const [waterGoalError, setWaterGoalError] = useState<string | null>(null);

  // Same "adjust state during render, once" pattern as the plan form.
  if (profile && !hasSyncedWaterGoal) {
    setHasSyncedWaterGoal(true);
    if (profile.water_goal_ml !== null && profile.water_goal_ml !== undefined) {
      setWaterGoalText(isWaterImperial ? String(Math.round(mlToFlOz(profile.water_goal_ml))) : String(profile.water_goal_ml));
    }
  }

  const defaultWaterGoalMl = profile ? getDefaultWaterGoalMl(profile.weight_kg) : null;
  const defaultWaterGoalText =
    defaultWaterGoalMl !== null ? (isWaterImperial ? String(Math.round(mlToFlOz(defaultWaterGoalMl))) : String(defaultWaterGoalMl)) : undefined;

  async function handleSaveWaterGoal() {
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
      goBackOr(router);
      return;
    }
    try {
      await updateProfile.mutateAsync({ water_goal_ml: waterGoalMl });
      haptic.success();
      goBackOr(router);
    } catch (e) {
      setWaterGoalError(e instanceof AppError ? t(e.i18nKey) : e instanceof Error ? e.message : t('common.genericError'));
    }
  }

  return (
    <FormScreen
      header={<ScreenHeader title={t('water.title')} onBack={() => goBackOr(router)} />}
      footer={
        profile ? (
          <Button variant="primary" fullWidth loading={updateProfile.isPending} onPress={handleSaveWaterGoal}>
            {t('settings.saveChanges')}
          </Button>
        ) : undefined
      }>
      {profile ? (
        <View style={styles.cardGap}>
          <NumberField
            label={t('water.dailyGoalLabel')}
            value={waterGoalText}
            onChangeText={setWaterGoalText}
            suffix={isWaterImperial ? 'fl oz' : t('common.ml')}
            keyboardType="number-pad"
            error={waterGoalError ?? undefined}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            {defaultWaterGoalText !== undefined
              ? t('water.autoGoalHintValue', { value: defaultWaterGoalText, unit: isWaterImperial ? 'fl oz' : t('common.ml') })
              : t('water.autoGoalHint')}
          </ThemedText>
        </View>
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  cardGap: {
    gap: Spacing.three,
  },
});

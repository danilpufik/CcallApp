import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { LinkAccountForm } from '@/components/auth/link-account-form';
import { ThemedText } from '@/components/themed-text';
import { Button, FormScreen, StepProgress } from '@/components/ui';
import { Layout, Spacing } from '@/constants/theme';
import { ONBOARDING_TOTAL_STEPS } from '@/features/onboarding/onboarding-context';
import { useAuth } from '@/features/auth/auth-context';

export default function OnboardingStep5() {
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();

  async function handleSkip() {
    await refreshProfile();
  }

  return (
    <FormScreen>
      {/* Same invisible-spacer treatment as step 1 — no `BackButton` here
       * either (skipping forward past the final step has no "back" to go
       * to), but the header row still needs to match steps 2-4's height. */}
      <View style={styles.headerRow}>
        <View style={styles.headerSpacer} />
        <StepProgress current={ONBOARDING_TOTAL_STEPS} total={ONBOARDING_TOTAL_STEPS} />
      </View>

      <ThemedText type="title">{t('onboarding.step5.title')}</ThemedText>
      <ThemedText type="default" themeColor="textSecondary">
        {t('onboarding.step5.subtitle')}
      </ThemedText>

      <LinkAccountForm
        footer={
          <View style={styles.skipRow}>
            {/* handleSkip is a plain refreshProfile() call — no mutation of its
             * own — so letting it fire while the form's own submit is still in
             * flight is harmless (worst case: two concurrent, idempotent
             * session re-evaluations); not worth threading the form's internal
             * `submitting` state out through a render prop just to disable this. */}
            <Button variant="ghost" onPress={handleSkip}>
              {t('onboarding.step5.skip')}
            </Button>
          </View>
        }
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  headerSpacer: {
    width: Layout.minTouch,
    height: Layout.minTouch,
  },
  skipRow: {
    alignItems: 'center',
  },
});

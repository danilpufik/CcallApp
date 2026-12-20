import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { LinkAccountForm } from '@/components/auth/link-account-form';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, FormScreen, StepProgress } from '@/components/ui';
import { Layout, Radius, Spacing } from '@/constants/theme';
import { ONBOARDING_TOTAL_STEPS } from '@/features/onboarding/onboarding-context';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/hooks/use-theme';

const BENEFIT_DOT_SIZE = 22;

function BenefitRow({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.benefitRow}>
      <View style={[styles.benefitDot, { backgroundColor: theme.primarySoft }]}>
        <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={13} tintColor={theme.onPrimarySoft} />
      </View>
      <ThemedText type="small" style={styles.benefitText}>
        {text}
      </ThemedText>
    </View>
  );
}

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

      <Card padded="large" style={styles.benefitsCard}>
        <BenefitRow text={t('onboarding.step5.benefit1')} />
        <BenefitRow text={t('onboarding.step5.benefit2')} />
        <BenefitRow text={t('onboarding.step5.benefit3')} />
      </Card>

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
  benefitsCard: {
    gap: Spacing.two,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  benefitDot: {
    width: BENEFIT_DOT_SIZE,
    height: BENEFIT_DOT_SIZE,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitText: {
    flex: 1,
  },
  skipRow: {
    alignItems: 'center',
  },
});

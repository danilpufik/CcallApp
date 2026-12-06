import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LinkAccountForm } from '@/components/auth/link-account-form';
import { ThemedText } from '@/components/themed-text';
import { Button, CenteredColumn } from '@/components/ui';
import { Layout } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';

export default function OnboardingStep5() {
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();

  async function handleSkip() {
    await refreshProfile();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <CenteredColumn>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="title">{t('onboarding.step5.title')}</ThemedText>
          <ThemedText type="default" themeColor="textSecondary">
            {t('onboarding.step5.subtitle')}
          </ThemedText>

          <LinkAccountForm
            footer={
              // handleSkip is a plain refreshProfile() call — no mutation of its
              // own — so letting it fire while the form's own submit is still in
              // flight is harmless (worst case: two concurrent, idempotent
              // session re-evaluations); not worth threading the form's internal
              // `submitting` state out through a render prop just to disable this.
              <Button variant="ghost" onPress={handleSkip}>
                {t('onboarding.step5.skip')}
              </Button>
            }
          />
        </ScrollView>
      </CenteredColumn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: Layout.screenPadding,
    gap: Layout.cardGap,
  },
});

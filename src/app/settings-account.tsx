import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LinkAccountForm } from '@/components/auth/link-account-form';
import { ThemedText } from '@/components/themed-text';
import { FormScreen, ScreenHeader } from '@/components/ui';
import { useAuth } from '@/features/auth/auth-context';
import { goBackOr } from '@/lib/navigation';

/** Attaching an email/password to an anonymous account — moved as-is from
 * the old single-screen `settings.tsx` (same `LinkAccountForm`, same
 * post-link success message), now its own push screen reached from the
 * "Прив'язати акаунт" row in "АКАУНТ" on the main Settings screen. */
export default function SettingsAccountScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const [linkedSuccessfully, setLinkedSuccessfully] = useState(false);

  if (!session) {
    return null;
  }

  const isAnonymous = session.user.is_anonymous === true;
  // The header reflects which of the two branches below is showing — an
  // already-linked user never sees the "Прив'яжіть акаунт" ask.
  const title = isAnonymous ? t('settings.linkAccountTitle') : t('settings.accountTitle');

  return (
    <FormScreen header={<ScreenHeader title={title} onBack={() => goBackOr(router)} />}>
      {isAnonymous ? (
        linkedSuccessfully ? (
          <View>
            <ThemedText type="smallBold">{t('settings.linkedTitle')}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('settings.linkedSubtitle')}
            </ThemedText>
          </View>
        ) : (
          <View>
            <ThemedText type="caption" themeColor="textSecondary">
              {t('settings.linkAccountSubtitle')}
            </ThemedText>
            <LinkAccountForm onLinked={() => setLinkedSuccessfully(true)} />
          </View>
        )
      ) : (
        <View>
          <ThemedText type="default">{session.user.email}</ThemedText>
        </View>
      )}
    </FormScreen>
  );
}

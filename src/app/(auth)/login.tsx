import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { ThemedText } from '@/components/themed-text';
import { BackButton, Button, FormScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEmailValid = EMAIL_PATTERN.test(email);
  const isPasswordValid = password.length > 0;
  const isValid = isEmailValid && isPasswordValid;

  async function handleSubmit() {
    if (!isValid) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        throw signInError;
      }
      // The auth guard in the root layout reacts to the new session on its own.
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormScreen
      footer={
        <Button variant="primary" fullWidth pill loading={submitting} disabled={!isValid} onPress={handleSubmit}>
          {t('auth.signIn')}
        </Button>
      }>
      <BackButton onPress={() => router.back()} />

      <ThemedText type="title" style={styles.title}>
        {t('auth.loginTitle')}
      </ThemedText>
      <ThemedText type="default" themeColor="textSecondary">
        {t('auth.loginSubtitle')}
      </ThemedText>

      <View style={styles.fields}>
        <AuthField
          label={t('settings.emailLabel')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          error={email.length > 0 && !isEmailValid ? t('settings.invalidEmail') : undefined}
        />

        <AuthField
          label={t('settings.passwordLabel')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
        />
      </View>

      {error ? (
        <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}

      <View style={styles.linkRow}>
        <Button variant="ghost" onPress={() => router.push('/(auth)/forgot-password')}>
          {t('auth.forgotPassword')}
        </Button>
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: Spacing.four,
  },
  fields: {
    gap: Spacing.three,
  },
  linkRow: {
    alignItems: 'flex-end',
  },
});

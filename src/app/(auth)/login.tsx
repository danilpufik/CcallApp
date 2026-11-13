import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui';
import { Layout, MaxContentWidth, Spacing } from '@/constants/theme';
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
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.centerWrap}>
          <AuthField
            label={t('settings.emailLabel')}
            value={email}
            onChangeText={setEmail}
            placeholder={t('settings.emailPlaceholder')}
            keyboardType="email-address"
            autoComplete="email"
            error={email.length > 0 && !isEmailValid ? t('settings.invalidEmail') : undefined}
          />

          <AuthField
            label={t('settings.passwordLabel')}
            value={password}
            onChangeText={setPassword}
            placeholder={t('settings.passwordPlaceholder')}
            secureTextEntry
            autoComplete="current-password"
          />

          {error ? (
            <ThemedText type="caption" themeColor="danger">
              {error}
            </ThemedText>
          ) : null}

          <Button variant="primary" fullWidth loading={submitting} disabled={!isValid} onPress={handleSubmit}>
            {t('auth.signIn')}
          </Button>

          <Button variant="ghost" onPress={() => router.push('/(auth)/forgot-password')}>
            {t('auth.forgotPassword')}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Layout.screenPadding,
  },
  centerWrap: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
  },
});

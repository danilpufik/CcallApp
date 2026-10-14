import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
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
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle">{t('auth.loginTitle')}</ThemedText>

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
        />

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        <Pressable onPress={handleSubmit} disabled={!isValid || submitting} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type={isValid ? 'backgroundSelected' : 'backgroundElement'} style={[styles.button, (!isValid || submitting) && styles.disabled]}>
            <ThemedText type="smallBold">{submitting ? '...' : t('auth.signIn')}</ThemedText>
          </ThemedView>
        </Pressable>

        <Pressable onPress={() => router.push('/(auth)/forgot-password')} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedText type="linkPrimary" style={styles.forgotPassword}>
            {t('auth.forgotPassword')}
          </ThemedText>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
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
  error: {
    color: '#E5484D',
  },
  button: {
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
  forgotPassword: {
    textAlign: 'center',
  },
});

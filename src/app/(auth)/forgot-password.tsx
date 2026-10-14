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
const MIN_PASSWORD_LENGTH = 6;

type Phase = 'email' | 'verify';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEmailValid = EMAIL_PATTERN.test(email);
  const isCodeValid = /^\d{6}$/.test(code);
  const isPasswordValid = newPassword.length >= MIN_PASSWORD_LENGTH;
  const isVerifyValid = isCodeValid && isPasswordValid;
  const primaryDisabled = submitting || (phase === 'email' ? !isEmailValid : !isVerifyValid);

  async function handleSendCode() {
    if (!isEmailValid) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email);
      if (resetError) {
        throw resetError;
      }
      setPhase('verify');
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetPassword() {
    if (!isVerifyValid) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: 'recovery',
      });
      if (verifyError) {
        throw verifyError;
      }

      const { error: passwordError } = await supabase.auth.updateUser({ password: newPassword });
      if (passwordError) {
        throw passwordError;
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
        <ThemedText type="subtitle">{t('auth.forgotPasswordTitle')}</ThemedText>

        {phase === 'email' ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              {t('auth.forgotPasswordIntro')}
            </ThemedText>
            <AuthField
              label={t('settings.emailLabel')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('settings.emailPlaceholder')}
              keyboardType="email-address"
              error={email.length > 0 && !isEmailValid ? t('settings.invalidEmail') : undefined}
            />
          </>
        ) : (
          <>
            <ThemedText type="small">{t('auth.codeSentWithNewPassword', { email })}</ThemedText>
            <AuthField
              label={t('settings.codeLabel')}
              value={code}
              onChangeText={setCode}
              placeholder={t('settings.codePlaceholder')}
              keyboardType="number-pad"
            />
            <AuthField
              label={t('auth.newPasswordLabel')}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder={t('settings.passwordPlaceholder')}
              secureTextEntry
              error={
                newPassword.length > 0 && !isPasswordValid
                  ? t('settings.minPasswordLength', { min: MIN_PASSWORD_LENGTH })
                  : undefined
              }
            />
          </>
        )}

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        <Pressable
          onPress={phase === 'email' ? handleSendCode : handleSetPassword}
          disabled={primaryDisabled}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundSelected" style={[styles.button, primaryDisabled && styles.disabled]}>
            <ThemedText type="smallBold">
              {submitting ? '...' : phase === 'email' ? t('settings.sendCode') : t('auth.setPassword')}
            </ThemedText>
          </ThemedView>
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
});

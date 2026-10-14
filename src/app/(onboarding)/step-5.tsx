import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

type Phase = 'form' | 'verify';

export default function OnboardingStep5() {
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();
  const [phase, setPhase] = useState<Phase>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEmailValid = EMAIL_PATTERN.test(email);
  const isPasswordValid = password.length >= MIN_PASSWORD_LENGTH;
  const isCodeValid = /^\d{6}$/.test(code);
  const isFormValid = isEmailValid && isPasswordValid;

  async function handleSendCode() {
    if (!isFormValid) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ email });
      if (updateError) {
        throw updateError;
      }
      setPhase('verify');
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyCode() {
    if (!isCodeValid) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: 'email_change',
      });
      if (verifyError) {
        throw verifyError;
      }

      const { error: passwordError } = await supabase.auth.updateUser({ password });
      if (passwordError) {
        throw passwordError;
      }

      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSkip() {
    await refreshProfile();
  }

  const primaryDisabled = submitting || (phase === 'form' ? !isFormValid : !isCodeValid);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle">{t('onboarding.step5.title')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('onboarding.step5.subtitle')}
        </ThemedText>

        {phase === 'form' ? (
          <>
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
              error={
                password.length > 0 && !isPasswordValid
                  ? t('settings.minPasswordLength', { min: MIN_PASSWORD_LENGTH })
                  : undefined
              }
            />
          </>
        ) : (
          <>
            <ThemedText type="small">{t('settings.codeSentMessage', { email })}</ThemedText>
            <AuthField
              label={t('settings.codeLabel')}
              value={code}
              onChangeText={setCode}
              placeholder={t('settings.codePlaceholder')}
              keyboardType="number-pad"
            />
          </>
        )}

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        <View style={styles.buttons}>
          <Pressable
            onPress={phase === 'form' ? handleSendCode : handleVerifyCode}
            disabled={primaryDisabled}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={[styles.button, primaryDisabled && styles.disabled]}>
              <ThemedText type="smallBold">
                {submitting ? '...' : phase === 'form' ? t('settings.sendCode') : t('settings.confirm')}
              </ThemedText>
            </ThemedView>
          </Pressable>

          <Pressable onPress={handleSkip} disabled={submitting} style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText type="link" themeColor="textSecondary" style={styles.skip}>
              {t('onboarding.step5.skip')}
            </ThemedText>
          </Pressable>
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
    padding: Spacing.four,
    gap: Spacing.four,
  },
  error: {
    color: '#E5484D',
  },
  buttons: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  button: {
    alignSelf: 'stretch',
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
  skip: {
    textAlign: 'center',
  },
});

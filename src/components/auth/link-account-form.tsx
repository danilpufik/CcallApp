import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { supabase } from '@/lib/supabase';

import { AuthField } from './auth-field';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

type Phase = 'form' | 'verify';

type LinkAccountFormProps = {
  /** Called after a successful link (right after `refreshProfile()`). */
  onLinked?: () => void;
  /** Extra content under the primary button — e.g. a "Skip" link. */
  footer?: ReactNode;
};

/**
 * Links an anonymous account to an email+password: email -> `updateUser`,
 * a verification code -> `verifyOtp('email_change')`, then the new
 * password -> `updateUser`, then `refreshProfile()`. Shared by
 * settings.tsx (account section) and onboarding/step-5.tsx — identical
 * flow in both places, differing only in what happens after linking
 * (`onLinked`) and whether there's a "skip" option (`footer`).
 */
export function LinkAccountForm({ onLinked, footer }: LinkAccountFormProps) {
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
  const primaryDisabled = submitting || (phase === 'form' ? !isFormValid : !isCodeValid);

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
      onLinked?.();
    } catch (e) {
      setError(e instanceof Error ? getAuthErrorMessage(e.message, t) : t('common.genericError'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.field}>
      {phase === 'form' ? (
        <>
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
            autoComplete="new-password"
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
            autoComplete="one-time-code"
          />
        </>
      )}

      {error ? (
        <ThemedText type="caption" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}

      <Button variant="primary" fullWidth loading={submitting} disabled={primaryDisabled} onPress={phase === 'form' ? handleSendCode : handleVerifyCode}>
        {phase === 'form' ? t('settings.sendCode') : t('settings.confirm')}
      </Button>

      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.three,
  },
});

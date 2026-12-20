import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AuthField } from '@/components/auth/auth-field';
import { ThemedText } from '@/components/themed-text';
import { BackButton, Button, FormScreen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { getAuthErrorMessage } from '@/features/auth/auth-errors';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const CONFIRM_ICON_SIZE = 56;

type Phase = 'email' | 'verify';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const theme = useTheme();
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
    <FormScreen
      footer={
        <Button
          variant="primary"
          fullWidth
          pill
          loading={submitting}
          disabled={primaryDisabled}
          onPress={phase === 'email' ? handleSendCode : handleSetPassword}>
          {phase === 'email' ? t('settings.sendCode') : t('auth.setPassword')}
        </Button>
      }>
      <BackButton onPress={() => router.back()} />

      <ThemedText type="title" style={styles.title}>
        {t('auth.forgotPasswordTitle')}
      </ThemedText>

      {phase === 'email' ? (
        <>
          <ThemedText type="default" themeColor="textSecondary">
            {t('auth.forgotPasswordIntro')}
          </ThemedText>
          <AuthField
            label={t('settings.emailLabel')}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoComplete="email"
            error={email.length > 0 && !isEmailValid ? t('settings.invalidEmail') : undefined}
          />
        </>
      ) : (
        <>
          {/* The mockup's "plain confirmation block" (icon + text + a dead-end
           * "back to login" button) doesn't fit this flow as-is: after the
           * code is sent, the user still has to enter that code + a new
           * password right here — there's no separate "nothing left to do"
           * state. This keeps the confirmation's visual language (icon in a
           * `primarySoft` circle) but pairs it with the still-required
           * fields below, instead of a dead end. */}
          <View style={styles.confirmRow}>
            <View style={[styles.confirmIcon, { backgroundColor: theme.primarySoft }]}>
              <SymbolView name={{ ios: 'envelope.fill', android: 'mail', web: 'mail' }} size={24} tintColor={theme.onPrimarySoft} />
            </View>
            <ThemedText type="small" style={styles.confirmText}>
              {t('auth.codeSentWithNewPassword', { email })}
            </ThemedText>
          </View>
          <AuthField
            label={t('settings.codeLabel')}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
          />
          <AuthField
            label={t('auth.newPasswordLabel')}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoComplete="new-password"
            error={newPassword.length > 0 && !isPasswordValid ? t('settings.minPasswordLength', { min: MIN_PASSWORD_LENGTH }) : undefined}
          />
        </>
      )}

      {error ? (
        <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: Spacing.four,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  confirmIcon: {
    width: CONFIRM_ICON_SIZE,
    height: CONFIRM_ICON_SIZE,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    flex: 1,
  },
});

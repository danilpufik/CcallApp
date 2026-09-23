import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthField } from '@/components/auth/auth-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { translateAuthError } from '@/features/auth/auth-errors';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

type Phase = 'form' | 'verify';

export default function SettingsScreen() {
  const { session, refreshProfile } = useAuth();
  const [phase, setPhase] = useState<Phase>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedSuccessfully, setLinkedSuccessfully] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isAnonymous = session?.user.is_anonymous === true;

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
      setError(e instanceof Error ? translateAuthError(e.message) : 'Сталася помилка. Спробуйте ще раз.');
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
      setLinkedSuccessfully(true);
    } catch (e) {
      setError(e instanceof Error ? translateAuthError(e.message) : 'Сталася помилка. Спробуйте ще раз.');
    } finally {
      setSubmitting(false);
    }
  }

  async function performDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error: invokeError } = await supabase.functions.invoke('delete-account');
      if (invokeError) {
        throw invokeError;
      }
      await supabase.auth.signOut();
      // The auth guard in the root layout reacts to the cleared session on its own.
    } catch (e) {
      setDeleteError(e instanceof Error ? translateAuthError(e.message) : 'Сталася помилка. Спробуйте ще раз.');
    } finally {
      setDeleting(false);
    }
  }

  function handleDeleteAccountPress() {
    Alert.alert(
      'Видалити акаунт назавжди?',
      'Цю дію неможливо скасувати. Усі ваші дані — профіль, історія харчування, історія ваги — будуть видалені назавжди.',
      [
        { text: 'Скасувати', style: 'cancel' },
        { text: 'Видалити', style: 'destructive', onPress: performDeleteAccount },
      ]
    );
  }

  function handleSignOutPress() {
    if (isAnonymous) {
      Alert.alert(
        'Вийти без збереження акаунту?',
        'У вас анонімний акаунт без прив’язаного email. Якщо вийдете зараз, весь прогрес, історія їжі та ваги будуть втрачені назавжди.',
        [
          { text: 'Скасувати', style: 'cancel' },
          { text: 'Вийти', style: 'destructive', onPress: () => supabase.auth.signOut() },
        ]
      );
      return;
    }
    supabase.auth.signOut();
  }

  if (!session) {
    return null;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        {isAnonymous ? (
          linkedSuccessfully ? (
            <ThemedView type="backgroundElement" style={styles.successCard}>
              <ThemedText type="smallBold">Акаунт прив&apos;язано!</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Тепер ви можете увійти з цим email на будь-якому пристрої.
              </ThemedText>
            </ThemedView>
          ) : (
            <>
              <ThemedText type="subtitle">Прив&apos;яжіть акаунт</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Зараз ваш акаунт анонімний. Додайте email і пароль, щоб не втратити прогрес.
              </ThemedText>

              {phase === 'form' ? (
                <>
                  <AuthField
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    error={email.length > 0 && !isEmailValid ? 'Некоректний формат email' : undefined}
                  />
                  <AuthField
                    label="Пароль"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    secureTextEntry
                    error={
                      password.length > 0 && !isPasswordValid ? `Мінімум ${MIN_PASSWORD_LENGTH} символів` : undefined
                    }
                  />
                </>
              ) : (
                <>
                  <ThemedText type="small">Ми надіслали код на {email}. Введіть його нижче.</ThemedText>
                  <AuthField
                    label="Код підтвердження"
                    value={code}
                    onChangeText={setCode}
                    placeholder="123456"
                    keyboardType="number-pad"
                  />
                </>
              )}

              {error ? (
                <ThemedText type="small" style={styles.error}>
                  {error}
                </ThemedText>
              ) : null}

              <Pressable
                onPress={phase === 'form' ? handleSendCode : handleVerifyCode}
                disabled={primaryDisabled}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView type="backgroundSelected" style={[styles.button, primaryDisabled && styles.disabled]}>
                  <ThemedText type="smallBold">
                    {submitting ? '...' : phase === 'form' ? 'Надіслати код' : 'Підтвердити'}
                  </ThemedText>
                </ThemedView>
              </Pressable>
            </>
          )
        ) : (
          <View style={styles.field}>
            <ThemedText type="subtitle">Акаунт</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {session.user.email}
            </ThemedText>
          </View>
        )}

        <Pressable onPress={handleSignOutPress} style={({ pressed }) => [styles.signOutWrapper, pressed && styles.pressed]}>
          <ThemedView type="backgroundElement" style={styles.button}>
            <ThemedText type="smallBold">Вийти</ThemedText>
          </ThemedView>
        </Pressable>

        <View style={styles.dangerZone}>
          <ThemedText type="smallBold">Видалити акаунт</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Назавжди видаляє акаунт і всі дані — профіль, історію харчування, історію ваги. Цю дію неможливо
            скасувати.
          </ThemedText>

          {deleteError ? (
            <ThemedText type="small" style={styles.error}>
              {deleteError}
            </ThemedText>
          ) : null}

          <Pressable
            onPress={handleDeleteAccountPress}
            disabled={deleting}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView
              lightColor="#E5484D"
              darkColor="#E5484D"
              style={[styles.button, deleting && styles.disabled]}>
              <ThemedText type="smallBold" style={styles.deleteButtonText}>
                {deleting ? '...' : 'Видалити акаунт'}
              </ThemedText>
            </ThemedView>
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
  field: {
    gap: Spacing.two,
  },
  successCard: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  error: {
    color: '#E5484D',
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
  signOutWrapper: {
    paddingTop: Spacing.three,
  },
  dangerZone: {
    gap: Spacing.two,
    paddingTop: Spacing.five,
  },
  deleteButtonText: {
    color: '#ffffff',
  },
});

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { translateAuthError } from '@/features/auth/auth-errors';
import { supabase } from '@/lib/supabase';

export default function AuthWelcome() {
  const router = useRouter();
  const [startingOnboarding, setStartingOnboarding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGetStarted() {
    setStartingOnboarding(true);
    setError(null);
    try {
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) {
        throw signInError;
      }
      // The auth guard in the root layout reacts to the new session on its own.
    } catch (e) {
      setError(e instanceof Error ? translateAuthError(e.message) : 'Сталася помилка. Спробуйте ще раз.');
    } finally {
      setStartingOnboarding(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <ThemedText type="title" style={styles.title}>
          CcallApp
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
          Розрахуйте свою денну норму калорій і слідкуйте за прогресом.
        </ThemedText>

        {error ? (
          <ThemedText type="small" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}

        <View style={styles.buttons}>
          <Pressable
            onPress={handleGetStarted}
            disabled={startingOnboarding}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={[styles.button, startingOnboarding && styles.disabled]}>
              <ThemedText type="smallBold">{startingOnboarding ? '...' : 'Почати'}</ThemedText>
            </ThemedView>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(auth)/login')}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundElement" style={styles.button}>
              <ThemedText type="smallBold">Увійти</ThemedText>
            </ThemedView>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
  },
  error: {
    color: '#E5484D',
    textAlign: 'center',
  },
  buttons: {
    gap: Spacing.two,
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

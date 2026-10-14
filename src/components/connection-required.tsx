import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

export interface ConnectionRequiredProps {
  onRetry: () => void;
}

// Shown instead of the Stack when AuthStatus is 'unverified' — we couldn't
// verify whether this (never-before-confirmed-online) user has a profile,
// and have no cached answer to fall back on (see auth-context.tsx). Unlike
// ErrorFallback, this renders inside the normal provider tree, so a plain
// t() is fine (i18n is already ready by the time RootNavigator mounts).
export function ConnectionRequired({ onRetry }: ConnectionRequiredProps) {
  const { t } = useTranslation();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ThemedView style={styles.content}>
        <ThemedText type="subtitle">{t('connectionRequired.title')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('connectionRequired.message')}
        </ThemedText>

        <Pressable onPress={onRetry} style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundSelected" style={styles.button}>
            <ThemedText type="smallBold">{t('errorBoundary.retry')}</ThemedText>
          </ThemedView>
        </Pressable>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.four,
    gap: Spacing.four,
    justifyContent: 'center',
  },
  button: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

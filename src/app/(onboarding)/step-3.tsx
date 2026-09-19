import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingFooter } from '@/components/onboarding/onboarding-footer';
import { OptionList } from '@/components/onboarding/option-list';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { ACTIVITY_LEVEL_OPTIONS } from '@/features/onboarding/activity-levels';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import type { ActivityLevel } from '@/lib/calorieMath';

export default function OnboardingStep3() {
  const router = useRouter();
  const { state, updateOnboarding } = useOnboarding();
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | null>(state.activityLevel);

  function handleNext() {
    if (activityLevel === null) {
      return;
    }
    updateOnboarding({ activityLevel });
    router.push('/(onboarding)/step-4');
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle">Рівень активності</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Оберіть варіант, що найкраще описує ваш звичайний тиждень.
        </ThemedText>

        <OptionList options={ACTIVITY_LEVEL_OPTIONS} value={activityLevel} onChange={setActivityLevel} />
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingFooter
          step={3}
          totalSteps={4}
          onBack={() => router.back()}
          onNext={handleNext}
          nextDisabled={activityLevel === null}
        />
      </View>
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
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
});

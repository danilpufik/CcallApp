import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProgressTrack } from '@/components/today/progress-bar';
import { computeProgressRatio } from '@/components/today/progress-ratio';
import { Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type OnboardingFooterProps = {
  step: number;
  totalSteps: number;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  nextLoading?: boolean;
};

export function OnboardingFooter({
  step,
  totalSteps,
  onBack,
  onNext,
  nextLabel,
  nextDisabled = false,
  nextLoading = false,
}: OnboardingFooterProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { widthPercent } = computeProgressRatio(step, totalSteps);

  return (
    <View style={styles.container}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={t('common.stepProgress', { step, totalSteps })}>
        <ProgressTrack widthPercent={widthPercent} color={theme.primary} thickness="thin" />
      </View>
      <View style={styles.buttonRow}>
        {onBack ? (
          <Button variant="secondary" onPress={onBack} style={styles.button}>
            {t('common.back')}
          </Button>
        ) : (
          <View style={styles.button} />
        )}
        <Button variant="primary" onPress={onNext} disabled={nextDisabled} loading={nextLoading} style={styles.button}>
          {nextLabel ?? t('common.next')}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    flex: 1,
  },
});

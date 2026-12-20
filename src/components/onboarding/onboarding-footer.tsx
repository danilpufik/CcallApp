import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

type OnboardingFooterProps = {
  onNext: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  nextLoading?: boolean;
};

/** The pinned primary CTA for an onboarding step — goes in `FormScreen`'s
 * `footer` slot. Back-navigation and the step indicator live in each
 * screen's own header row (`BackButton` + `StepProgress`) instead. */
export function OnboardingFooter({ onNext, nextLabel, nextDisabled = false, nextLoading = false }: OnboardingFooterProps) {
  const { t } = useTranslation();

  return (
    <Button variant="primary" fullWidth pill onPress={onNext} disabled={nextDisabled} loading={nextLoading}>
      {nextLabel ?? t('common.next')}
    </Button>
  );
}

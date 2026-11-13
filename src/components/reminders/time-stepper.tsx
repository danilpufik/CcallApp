import { useTranslation } from 'react-i18next';

import { Stepper } from '@/components/ui';
import type { TimeOfDay } from '@/features/reminders/reminder-settings';
import { shiftTime } from '@/features/reminders/shift-time';

const STEP_MINUTES = 15;

type TimeStepperProps = {
  time: TimeOfDay;
  onChange: (next: TimeOfDay) => void;
  disabled?: boolean;
};

function format(time: TimeOfDay): string {
  return `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
}

// No new packages for time pickers (per task constraints) — a simple
// +/-15 minute stepper that works identically on iOS, Android and web.
export function TimeStepper({ time, onChange, disabled }: TimeStepperProps) {
  const { t } = useTranslation();

  return (
    <Stepper
      display={format(time)}
      onDecrement={() => onChange(shiftTime(time, -STEP_MINUTES))}
      onIncrement={() => onChange(shiftTime(time, STEP_MINUTES))}
      disabled={disabled}
      decrementLabel={t('common.decrease')}
      incrementLabel={t('common.increase')}
    />
  );
}

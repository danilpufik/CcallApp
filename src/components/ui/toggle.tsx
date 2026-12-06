import { Switch } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';

type ToggleProps = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
};

/** Thin themed wrapper over RN's own `Switch` — replaces the "Увімкнено/
 * Вимкнено" `SegmentedControl` pairs in reminders.tsx with a native
 * platform switch. */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled }: ToggleProps) {
  const theme = useTheme();

  return (
    <Switch
      value={value}
      onValueChange={(next) => {
        haptic.selection();
        onValueChange(next);
      }}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      // Off track: `muted` is nearly the card colour in light mode (invisible
      // switch) — textSecondary at 40% alpha (`66` suffix on a 6-digit hex)
      // stays visible on both surfaces in both themes.
      trackColor={{ false: `${theme.textSecondary}66`, true: theme.primary }}
      ios_backgroundColor={`${theme.textSecondary}66`}
      thumbColor={value ? theme.onPrimary : theme.backgroundElement}
    />
  );
}

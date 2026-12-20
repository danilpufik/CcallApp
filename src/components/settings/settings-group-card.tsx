import type { PropsWithChildren } from 'react';

import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The bordered card wrapping one settings group's rows — `paddingHorizontal`
 * only, since each row carries its own vertical padding and hairline
 * divider (see `SettingsRow`). */
export function SettingsGroupCard({ children }: PropsWithChildren) {
  const theme = useTheme();
  return (
    <ThemedView
      type="backgroundElement"
      style={{
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: Radius.xl,
        paddingHorizontal: 14,
        marginTop: Spacing.two,
      }}>
      {children}
    </ThemedView>
  );
}

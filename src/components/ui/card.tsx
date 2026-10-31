import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { ThemedView } from '@/components/themed-view';
import { Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type CardProps = PropsWithChildren<{
  /** `false` removes all padding (the caller manages its own); `'large'`
   * uses `Layout.cardPaddingLarge` instead of the default `cardPadding`. */
  padded?: 'default' | 'large' | false;
  /** Switches the 1px border to `primary` — e.g. a selected option card. */
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}>;

export function Card({ children, padded = 'default', selected = false, style }: CardProps) {
  const theme = useTheme();

  return (
    <ThemedView
      type="backgroundElement"
      style={[
        {
          borderWidth: 1,
          borderColor: selected ? theme.primary : theme.border,
          borderRadius: Radius.lg,
          padding: padded === 'large' ? Layout.cardPaddingLarge : padded === 'default' ? Layout.cardPadding : 0,
        },
        style,
      ]}>
      {children}
    </ThemedView>
  );
}

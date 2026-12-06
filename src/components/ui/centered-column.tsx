import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { MaxContentWidth } from '@/constants/theme';

type CenteredColumnProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Caps a screen's content at `MaxContentWidth` and centers it — on web, a
 * phone-width form stretched across a full browser window reads as broken,
 * not responsive. `width: '100%'` (not `alignSelf: 'stretch'`) is what lets
 * `maxWidth` actually cap the column instead of being overridden by the
 * stretch; `flex: 1` so a `ScrollView`/footer button row inside still lays
 * out normally. On a phone-width screen this is a no-op (the screen itself
 * is already narrower than `MaxContentWidth`).
 */
export function CenteredColumn({ children, style }: CenteredColumnProps) {
  return <View style={[styles.column, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  column: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
    maxWidth: MaxContentWidth,
  },
});

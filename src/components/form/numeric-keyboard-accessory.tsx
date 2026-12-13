import { useTranslation } from 'react-i18next';
import { InputAccessoryView, Keyboard, Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Layout, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { PressableScale } from '../ui/pressable-scale';

// Shared across every numeric-keyboard NumberField so iOS doesn't duplicate
// an InputAccessoryView per field (which breaks on multiple fields sharing
// one nativeID across screens) — mount this once, in app/_layout.tsx.
export const NUMERIC_KEYBOARD_ACCESSORY_ID = 'numeric-keyboard-accessory';

export function NumericKeyboardAccessory() {
  const { t } = useTranslation();
  const theme = useTheme();

  if (Platform.OS !== 'ios') {
    return null;
  }

  return (
    <InputAccessoryView nativeID={NUMERIC_KEYBOARD_ACCESSORY_ID}>
      <View style={[styles.bar, { backgroundColor: theme.backgroundElement, borderTopColor: theme.border }]}>
        <PressableScale onPress={() => Keyboard.dismiss()} hitSlop={8}>
          <ThemedText type="default" style={{ color: theme.primary }}>
            {t('common.done')}
          </ThemedText>
        </PressableScale>
      </View>
    </InputAccessoryView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    height: Layout.controlHeight,
    paddingHorizontal: Layout.screenPadding,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.two,
  },
});

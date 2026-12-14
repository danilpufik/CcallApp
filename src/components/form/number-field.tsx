import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { interFont, Layout, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { NUMERIC_KEYBOARD_ACCESSORY_ID } from './numeric-keyboard-accessory';
import { NO_FOCUS_OUTLINE } from './web-input-style';

type NumberFieldProps = {
  /** Omit (or pass `undefined`) to skip the caption row entirely — for a
   * field whose label is already shown by a surrounding card/header. */
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  suffix?: string;
  error?: string;
  keyboardType?: KeyboardTypeOptions;
  style?: object;
};

export function NumberField({
  label,
  value,
  onChangeText,
  suffix,
  error,
  keyboardType = 'decimal-pad',
  style,
}: NumberFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? theme.danger : focused ? theme.primary : theme.border;

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {label}
        </ThemedText>
      ) : null}
      <View style={[styles.inputRow, { backgroundColor: theme.background, borderColor }]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType={keyboardType}
          inputAccessoryViewID={Platform.OS === 'ios' ? NUMERIC_KEYBOARD_ACCESSORY_ID : undefined}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          style={[styles.input, NO_FOCUS_OUTLINE, { color: theme.text, includeFontPadding: false }]}
          textAlignVertical="center"
        />
        {suffix ? (
          <ThemedText type="small" themeColor="textSecondary">
            {suffix}
          </ThemedText>
        ) : null}
      </View>
      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    height: Layout.controlHeight,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 16,
    ...interFont(500),
    padding: 0,
  },
});

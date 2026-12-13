import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { interFont, Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { NO_FOCUS_OUTLINE } from './web-input-style';

type SearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  accessibilityLabel: string;
  autoFocus?: boolean;
};

export function SearchField({ value, onChangeText, placeholder, accessibilityLabel, autoFocus }: SearchFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.row, { backgroundColor: theme.backgroundElement, borderColor: focused ? theme.primary : theme.border }]}>
      <SymbolView
        name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
        size={18}
        tintColor={theme.textSecondary}
      />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        autoFocus={autoFocus}
        accessibilityLabel={accessibilityLabel}
        selectionColor={theme.primary}
        cursorColor={theme.primary}
        style={[styles.input, NO_FOCUS_OUTLINE, { color: theme.text, includeFontPadding: false }]}
        textAlignVertical="center"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: Layout.controlHeight,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 16,
    ...interFont(400),
    padding: 0,
  },
});

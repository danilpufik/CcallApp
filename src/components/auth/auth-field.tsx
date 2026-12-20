import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions, type TextInputProps } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { NO_FOCUS_OUTLINE } from '@/components/form/web-input-style';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useFieldFocusBorder } from '@/hooks/use-field-focus-border';
import { useShakeOnError } from '@/hooks/use-shake-on-error';
import { useTheme } from '@/hooks/use-theme';

const FIELD_MIN_HEIGHT = 52;

type AuthFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  /** Lets password managers and (on a code field) OS code autofill work. */
  autoComplete?: TextInputProps['autoComplete'];
};

export function AuthField({
  label,
  value,
  onChangeText,
  error,
  secureTextEntry = false,
  autoCapitalize = 'none',
  keyboardType = 'default',
  multiline = false,
  autoComplete,
}: AuthFieldProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [revealed, setRevealed] = useState(false);
  const { onFocus, onBlur, baseBorderColor, focusBorderColor, overlayStyle } = useFieldFocusBorder(!!error);
  const shakeStyle = useShakeOnError(!!error);

  return (
    <View style={styles.container}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <Animated.View
        style={[styles.inputRow, { backgroundColor: theme.background, borderColor: baseBorderColor }, multiline && styles.multilineRow, shakeStyle]}>
        <Animated.View pointerEvents="none" style={[styles.focusOverlay, { borderColor: focusBorderColor }, overlayStyle]} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onBlur={onBlur}
          secureTextEntry={secureTextEntry && !revealed}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          autoComplete={autoComplete}
          keyboardType={keyboardType}
          multiline={multiline}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          style={[styles.input, NO_FOCUS_OUTLINE, { color: theme.text, includeFontPadding: false }, multiline && styles.multilineInput]}
          textAlignVertical={multiline ? 'top' : 'center'}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setRevealed((prev) => !prev)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={revealed ? t('auth.hidePassword') : t('auth.showPassword')}>
            <SymbolView
              name={{
                ios: revealed ? 'eye.slash' : 'eye',
                android: revealed ? 'visibility_off' : 'visibility',
                web: revealed ? 'visibility_off' : 'visibility',
              }}
              size={20}
              tintColor={theme.textSecondary}
            />
          </Pressable>
        ) : null}
      </Animated.View>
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
    minHeight: FIELD_MIN_HEIGHT,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
  },
  focusOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderRadius: Radius.lg,
  },
  multilineRow: {
    paddingVertical: Spacing.two,
  },
  input: {
    flex: 1,
    fontSize: 16,
    ...interFont(500),
    padding: 0,
  },
  multilineInput: {
    minHeight: 72,
  },
});

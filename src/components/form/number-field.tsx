import { useRef, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useFieldFocusBorder } from '@/hooks/use-field-focus-border';
import { useShakeOnError } from '@/hooks/use-shake-on-error';
import { useTheme } from '@/hooks/use-theme';

import { NUMERIC_KEYBOARD_ACCESSORY_ID } from './numeric-keyboard-accessory';
import { NO_FOCUS_OUTLINE } from './web-input-style';

const FIELD_MIN_HEIGHT = 52;
const LARGE_FIELD_MIN_HEIGHT = 72;
const LARGE_FONT_SIZE = 40;
const LARGE_MAX_FONT_SIZE_MULTIPLIER = 1.2;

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
  /** 'compact' (default) is the existing small left-aligned field used
   * everywhere. 'large' is onboarding step 1's big-centered-number cell
   * (age/height/weight) — same value/validation/error wiring, just a
   * different shell: bigger centered digits, a `backgroundElement` cell
   * instead of `background`, the unit sitting right after the number
   * instead of pinned to the row's far edge. */
  display?: 'compact' | 'large';
};

export function NumberField({
  label,
  value,
  onChangeText,
  suffix,
  error,
  keyboardType = 'decimal-pad',
  style,
  display = 'compact',
}: NumberFieldProps) {
  const theme = useTheme();
  const { onFocus, onBlur, baseBorderColor, focusBorderColor, overlayStyle } = useFieldFocusBorder(!!error);
  const shakeStyle = useShakeOnError(!!error);
  const isLarge = display === 'large';
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {label}
        </ThemedText>
      ) : null}
      {/* The whole cell focuses the input: in the 'large' display the
       * TextInput is content-width (flex: 0), so an empty one is nearly
       * zero-wide and almost impossible to tap on its own. */}
      <Pressable onPress={() => inputRef.current?.focus()} accessible={false}>
      <Animated.View
        style={[
          styles.inputRow,
          { backgroundColor: isLarge ? theme.backgroundElement : theme.background, borderColor: baseBorderColor },
          isLarge && styles.inputRowLarge,
          shakeStyle,
        ]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.focusOverlay, { borderColor: focusBorderColor }, isLarge && styles.focusOverlayLarge, overlayStyle]}
        />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onBlur={onBlur}
          keyboardType={keyboardType}
          inputAccessoryViewID={Platform.OS === 'ios' ? NUMERIC_KEYBOARD_ACCESSORY_ID : undefined}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          style={[styles.input, isLarge && styles.inputLarge, NO_FOCUS_OUTLINE, { color: theme.text, includeFontPadding: false }]}
          textAlignVertical="center"
          placeholder={isLarge ? '0' : undefined}
          placeholderTextColor={`${theme.textSecondary}66`}
          maxFontSizeMultiplier={isLarge ? LARGE_MAX_FONT_SIZE_MULTIPLIER : undefined}
        />
        {suffix ? (
          <ThemedText
            type={isLarge ? 'default' : 'small'}
            themeColor="textSecondary"
            style={isLarge && styles.suffixLarge}
            maxFontSizeMultiplier={isLarge ? LARGE_MAX_FONT_SIZE_MULTIPLIER : undefined}>
            {suffix}
          </ThemedText>
        ) : null}
      </Animated.View>
      </Pressable>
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
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
  },
  inputRowLarge: {
    minHeight: LARGE_FIELD_MIN_HEIGHT,
    borderRadius: Radius.xl,
    justifyContent: 'center',
    alignItems: 'flex-end',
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
  focusOverlayLarge: {
    borderRadius: Radius.xl,
  },
  input: {
    flex: 1,
    fontSize: 16,
    ...interFont(500),
    padding: 0,
  },
  inputLarge: {
    flex: 0,
    flexShrink: 1,
    minWidth: 32,
    fontSize: LARGE_FONT_SIZE,
    letterSpacing: -1,
    textAlign: 'center',
    ...interFont(600),
  },
  suffixLarge: {
    marginBottom: 6,
  },
});

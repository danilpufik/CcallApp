import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useFieldErrorVisibility } from '@/hooks/use-field-error-visibility';
import { useFieldFocusBorder } from '@/hooks/use-field-focus-border';
import { useShakeOnError } from '@/hooks/use-shake-on-error';
import { useTheme } from '@/hooks/use-theme';

import { NUMERIC_KEYBOARD_ACCESSORY_ID } from './numeric-keyboard-accessory';
import { NO_FOCUS_OUTLINE } from './web-input-style';

const FIELD_MIN_HEIGHT = 52;
const LARGE_FIELD_MIN_HEIGHT = 72;
const LARGE_FONT_SIZE = 40;
const LARGE_MAX_FONT_SIZE_MULTIPLIER = 1.2;
// Reserved width for the absolutely-positioned suffix (e.g. "років"/"years"),
// so the centered number's own padding never depends on the suffix's actual
// (unmeasured) width.
const LARGE_SUFFIX_RESERVED_WIDTH = Spacing.six;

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
   * different shell: bigger digits centered in the whole cell, a
   * `backgroundElement` cell instead of `background`, and the unit fixed
   * to the cell's right inner edge (not next to the number) so typing
   * more/fewer digits never shifts either one. */
  display?: 'compact' | 'large';
  /** For a validation message that combines two separate fields (e.g.
   * feet+inches) and so is rendered by the screen itself instead of this
   * field's own `error` prop — lets the screen drive its own
   * `useFieldErrorVisibility` with the same focus signal this field uses
   * internally. */
  onFocusChange?: (focused: boolean) => void;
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
  onFocusChange,
}: NumberFieldProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const { visibleError } = useFieldErrorVisibility(error, isFocused);
  const { baseBorderColor, focusBorderColor, overlayStyle } = useFieldFocusBorder(!!visibleError, isFocused);
  const shakeStyle = useShakeOnError(!!visibleError);
  const isLarge = display === 'large';
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  return (
    <View style={[styles.container, style]}>
      {label ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {label}
        </ThemedText>
      ) : null}
      {/* The whole cell focuses the input, so even the padding around a
       * short/empty value is still tappable. */}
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
          onFocus={() => {
            setIsFocused(true);
            onFocusChange?.(true);
          }}
          onBlur={() => {
            setIsFocused(false);
            onFocusChange?.(false);
          }}
          keyboardType={keyboardType}
          inputAccessoryViewID={Platform.OS === 'ios' ? NUMERIC_KEYBOARD_ACCESSORY_ID : undefined}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          style={[
            styles.input,
            isLarge && styles.inputLarge,
            isLarge && suffix ? styles.inputLargeWithSuffix : null,
            NO_FOCUS_OUTLINE,
            { color: theme.text, includeFontPadding: false },
          ]}
          textAlignVertical="center"
          placeholder={isLarge ? '0' : undefined}
          placeholderTextColor={`${theme.textSecondary}66`}
          maxFontSizeMultiplier={isLarge ? LARGE_MAX_FONT_SIZE_MULTIPLIER : undefined}
        />
        {suffix && isLarge ? (
          <View style={styles.suffixLargeWrap} pointerEvents="none">
            <ThemedText type="default" themeColor="textSecondary" numberOfLines={1} maxFontSizeMultiplier={LARGE_MAX_FONT_SIZE_MULTIPLIER}>
              {suffix}
            </ThemedText>
          </View>
        ) : null}
        {suffix && !isLarge ? (
          <ThemedText type="small" themeColor="textSecondary">
            {suffix}
          </ThemedText>
        ) : null}
      </Animated.View>
      </Pressable>
      {visibleError ? (
        <ThemedText type="small" themeColor="danger">
          {visibleError}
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
    flex: 1,
    fontSize: LARGE_FONT_SIZE,
    letterSpacing: -1,
    textAlign: 'center',
    ...interFont(600),
  },
  // Reserves room so the centered number never runs under the
  // absolutely-positioned suffix (whose own width isn't known here).
  inputLargeWithSuffix: {
    paddingRight: LARGE_SUFFIX_RESERVED_WIDTH,
  },
  // Fixed to the cell's right inner edge regardless of the number's
  // length, so the unit never shifts position while typing.
  suffixLargeWrap: {
    position: 'absolute',
    right: 14,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
});

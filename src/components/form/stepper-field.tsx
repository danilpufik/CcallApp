import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { interFont, Radius, Spacing } from '@/constants/theme';
import { useFieldErrorVisibility } from '@/hooks/use-field-error-visibility';
import { useFieldFocusBorder } from '@/hooks/use-field-focus-border';
import { useRepeatPress } from '@/hooks/use-repeat-press';
import { useShakeOnError } from '@/hooks/use-shake-on-error';
import { useTheme } from '@/hooks/use-theme';

import { NUMERIC_KEYBOARD_ACCESSORY_ID } from './numeric-keyboard-accessory';
import { PressableScale } from '../ui/pressable-scale';
import { NO_FOCUS_OUTLINE } from './web-input-style';

const BUTTON_SIZE_TILE = 36;
const BUTTON_SIZE_ROW = 40;
const BUTTON_HIT_TARGET = 44;

type StepperButtonProps = {
  symbol: '−' | '+';
  size: number;
  accessibilityLabel: string;
  disabled?: boolean;
  onPressIn: () => void;
  onPressOut: () => void;
};

function StepperButton({ symbol, size, accessibilityLabel, disabled = false, onPressIn, onPressOut }: StepperButtonProps) {
  const theme = useTheme();
  const hitSlop = Math.ceil((BUTTON_HIT_TARGET - size) / 2);

  return (
    <PressableScale
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.stepButton,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: `${theme.textSecondary}1F` },
        disabled && styles.stepButtonDisabled,
        pressed && !disabled && styles.pressed,
      ]}>
      <ThemedText type="smallBold">{symbol}</ThemedText>
    </PressableScale>
  );
}

type StepperFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  suffix?: string;
  error?: string;
  keyboardType?: KeyboardTypeOptions;
  onStep: (delta: 1 | -1) => void;
  /** 'tile' — step 1's age/height/weight cell, label-number-suffix stacked
   * with the +/- row at the bottom. 'row' — step 2's full-width goal/
   * timeframe card, label+number on the left and +/- on the right. */
  layout: 'tile' | 'row';
  style?: StyleProp<ViewStyle>;
  onFocusChange?: (focused: boolean) => void;
  decrementDisabled?: boolean;
  incrementDisabled?: boolean;
};

/** A `NumberField`-equivalent that also offers "-/+" buttons — built on the
 * exact same focus-border/error-visibility/shake hooks as `NumberField`, so
 * it reads and feels identical, just with a different shell. Holding either
 * button repeats the step (see `useRepeatPress`); manual typing still works
 * through the same `value`/`onChangeText` the caller already owns. */
export function StepperField({
  label,
  value,
  onChangeText,
  suffix,
  error,
  keyboardType = 'decimal-pad',
  onStep,
  layout,
  style,
  onFocusChange,
  decrementDisabled = false,
  incrementDisabled = false,
}: StepperFieldProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const { visibleError } = useFieldErrorVisibility(error, isFocused);
  const { baseBorderColor, focusBorderColor, overlayStyle } = useFieldFocusBorder(!!visibleError, isFocused);
  const shakeStyle = useShakeOnError(!!visibleError);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const decrementRepeat = useRepeatPress(() => onStep(-1), decrementDisabled);
  const incrementRepeat = useRepeatPress(() => onStep(1), incrementDisabled);

  function focusInput() {
    inputRef.current?.focus();
  }

  const input = (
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
        layout === 'tile' ? styles.inputTile : styles.inputRow,
        NO_FOCUS_OUTLINE,
        { color: theme.text, includeFontPadding: false },
      ]}
      textAlign={layout === 'tile' ? 'center' : 'left'}
      textAlignVertical="center"
      placeholder={'0'}
      placeholderTextColor={`${theme.textSecondary}66`}
      maxFontSizeMultiplier={1.2}
    />
  );

  return (
    <View style={[styles.container, style]}>
      <Animated.View
        style={[
          styles.card,
          layout === 'row' && styles.cardRow,
          { backgroundColor: theme.backgroundElement, borderColor: baseBorderColor },
          shakeStyle,
        ]}>
        <Animated.View pointerEvents="none" style={[styles.focusOverlay, { borderColor: focusBorderColor }, overlayStyle]} />
        {layout === 'tile' ? (
          <>
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {label}
            </ThemedText>
            <Pressable onPress={focusInput} accessible={false}>
              {input}
            </Pressable>
            {suffix ? (
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {suffix}
              </ThemedText>
            ) : null}
            <View style={styles.tileButtonsRow}>
              <StepperButton
                symbol="−"
                size={BUTTON_SIZE_TILE}
                accessibilityLabel={t('common.decrease')}
                disabled={decrementDisabled}
                onPressIn={decrementRepeat.onPressIn}
                onPressOut={decrementRepeat.onPressOut}
              />
              <StepperButton
                symbol="+"
                size={BUTTON_SIZE_TILE}
                accessibilityLabel={t('common.increase')}
                disabled={incrementDisabled}
                onPressIn={incrementRepeat.onPressIn}
                onPressOut={incrementRepeat.onPressOut}
              />
            </View>
          </>
        ) : (
          <>
            <View style={styles.rowLeft}>
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {label}
              </ThemedText>
              <Pressable onPress={focusInput} accessible={false} style={styles.rowInputWrap}>
                {input}
                {suffix ? (
                  <ThemedText type="default" themeColor="textSecondary" numberOfLines={1}>
                    {suffix}
                  </ThemedText>
                ) : null}
              </Pressable>
            </View>
            <View style={styles.rowButtonsRow}>
              <StepperButton
                symbol="−"
                size={BUTTON_SIZE_ROW}
                accessibilityLabel={t('common.decrease')}
                disabled={decrementDisabled}
                onPressIn={decrementRepeat.onPressIn}
                onPressOut={decrementRepeat.onPressOut}
              />
              <StepperButton
                symbol="+"
                size={BUTTON_SIZE_ROW}
                accessibilityLabel={t('common.increase')}
                disabled={incrementDisabled}
                onPressIn={incrementRepeat.onPressIn}
                onPressOut={incrementRepeat.onPressOut}
              />
            </View>
          </>
        )}
      </Animated.View>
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
  card: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.three,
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
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  tileButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  rowLeft: {
    flex: 1,
    gap: Spacing.one,
  },
  rowInputWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  rowButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  inputTile: {
    fontSize: 32,
    letterSpacing: -0.5,
    textAlign: 'center',
    padding: 0,
    ...interFont(600),
  },
  inputRow: {
    fontSize: 34,
    letterSpacing: -0.5,
    padding: 0,
    minWidth: 48,
    ...interFont(600),
  },
  stepButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonDisabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});

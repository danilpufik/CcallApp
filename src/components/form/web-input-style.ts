import { Platform, type TextStyle } from 'react-native';

/**
 * Web only: Chrome draws its own focus ring (`outline-style: auto`) INSIDE
 * our bordered input row, on top of the row's primary-colored focus border.
 * `outlineWidth: 0` does not remove an `auto` outline — `outlineStyle: 'none'`
 * does (the RN `TextStyle` type doesn't list `'none'`, hence the cast).
 * `undefined` on native, where the style prop is simply ignored.
 */
export const NO_FOCUS_OUTLINE: TextStyle | undefined = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

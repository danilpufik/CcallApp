import { StyleSheet, type TextStyle } from 'react-native';

import { InterFontFamily } from '@/constants/theme';

import { themedTextStyles } from './themed-text-styles';

// `code` stays on the platform monospace font on purpose (see its comment in
// themed-text.tsx); `numeric` only sets fontVariant and carries no weight.
const STYLES_USING_INTER = Object.keys(themedTextStyles).filter((key) => key !== 'code' && key !== 'numeric');

describe('themedTextStyles Inter font coverage', () => {
  it.each(STYLES_USING_INTER)('"%s" uses a fontWeight present in InterFontFamily, with a matching fontFamily', (key) => {
    const flattened: TextStyle = StyleSheet.flatten(themedTextStyles[key as keyof typeof themedTextStyles]);
    const weight = flattened.fontWeight;

    expect(weight).toBeDefined();
    expect(Object.keys(InterFontFamily)).toContain(String(weight));
    expect(flattened.fontFamily).toBe(InterFontFamily[Number(weight) as keyof typeof InterFontFamily]);
  });
});

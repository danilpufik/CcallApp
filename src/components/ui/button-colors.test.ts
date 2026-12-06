import { Colors } from '@/constants/theme';

import { getButtonColors } from './button-colors';

const theme = Colors.light;

describe('getButtonColors', () => {
  it('primary: solid primary background, onPrimary text, no border', () => {
    expect(getButtonColors('primary', false, theme)).toEqual({
      background: theme.primary,
      text: theme.onPrimary,
      borderColor: null,
    });
  });

  it('secondary: card background, normal text, bordered', () => {
    expect(getButtonColors('secondary', false, theme)).toEqual({
      background: theme.backgroundElement,
      text: theme.text,
      borderColor: theme.border,
    });
  });

  it('soft: primarySoft background, onPrimarySoft text, no border', () => {
    expect(getButtonColors('soft', false, theme)).toEqual({
      background: theme.primarySoft,
      text: theme.onPrimarySoft,
      borderColor: null,
    });
  });

  it('ghost: transparent background, primary text, no border', () => {
    expect(getButtonColors('ghost', false, theme)).toEqual({
      background: 'transparent',
      text: theme.primary,
      borderColor: null,
    });
  });

  it('danger: transparent background, danger text, no border', () => {
    expect(getButtonColors('danger', false, theme)).toEqual({
      background: 'transparent',
      text: theme.danger,
      borderColor: null,
    });
  });

  it('destructive: solid danger background, onPrimary text, no border — distinct from the outline "danger" variant', () => {
    expect(getButtonColors('destructive', false, theme)).toEqual({
      background: theme.danger,
      text: theme.onPrimary,
      borderColor: null,
    });
    expect(getButtonColors('destructive', false, theme).background).not.toBe(getButtonColors('danger', false, theme).background);
  });

  it('disabled does not change the color selection for any variant (opacity handles the dimming instead)', () => {
    const variants = ['primary', 'secondary', 'soft', 'ghost', 'danger', 'destructive'] as const;
    for (const variant of variants) {
      expect(getButtonColors(variant, true, theme)).toEqual(getButtonColors(variant, false, theme));
    }
  });
});

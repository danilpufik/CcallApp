/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    // Progress screen's per-macro charts (protein/carbs/fat) and their goal
    // line — kept as their own tokens (not reused from elsewhere) so a
    // future redesign can retune just these without touching UI chrome.
    chart1: '#3C87F7',
    chart2: '#30A46C',
    chart3: '#F5A623',
    chartTarget: '#8E8E93',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    // Lightened versions of the light-theme hues for sufficient contrast
    // against the dark backgrounds above.
    chart1: '#5B9DFF',
    chart2: '#4CC38A',
    chart3: '#FFB84D',
    chartTarget: '#9BA1A6',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

// Web renders its tab bar as an absolutely-positioned overlay at the TOP of
// the screen (see components/app-tabs.web.tsx) instead of native's bottom
// tabs, so screens need top clearance there instead of BottomTabInset.
// Height computed from that component's own styles, not eyeballed:
//   tabListContainer padding (Spacing.three = 16, top + bottom)        = 32
//   + innerContainer paddingVertical (Spacing.two = 8, top + bottom)   = 16
//   + tabButtonView paddingVertical (Spacing.one = 4, top + bottom)    =  8
//   + ThemedText type="small" lineHeight                                = 20
//   total                                                               = 76
export const TopTabInset = Platform.select({ web: 76 }) ?? 0;

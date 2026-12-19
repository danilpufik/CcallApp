/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

// "Calm minimalism, merlot accent" — burgundy palette (variant 2, "Мерло"):
// cool neutral surfaces + a berry-wine primary. Danger is a deliberate orange-red
// and `fat` a teal so neither collides with the burgundy primary. backgroundElement/backgroundSelected are
// legacy names kept for the whole app's sake (every existing screen depends
// on them) — only their VALUES change here; new screens should prefer the
// newer, more specific tokens (muted/border/primary/primarySoft/etc.).
const light = {
  text: '#1D1719',
  background: '#F7F5F6',
  backgroundElement: '#FFFFFF', // legacy name for "surface"
  backgroundSelected: '#F6E3E9', // legacy name; soft merlot fill, same value as primarySoft
  textSecondary: '#625A5D',
  muted: '#EFEBED',
  border: '#E3DDE0',
  primary: '#8C2444',
  primarySoft: '#F6E3E9',
  onPrimary: '#FFFFFF',
  onPrimarySoft: '#66102B',
  protein: '#4A78B0',
  carbs: '#B8822A',
  fat: '#3E8E8A',
  // Soft chip backgrounds for the per-macro colored chips ("Б 3,6") — a
  // tinted fill under the macro's own hue, not the same solid color used
  // for rings/bars (see theme.test.ts's contrast pairs for the check).
  proteinSoft: '#DFE4EC',
  carbsSoft: '#EEE5D9',
  fatSoft: '#DDE7E7',
  onProteinSoft: '#3A6496',
  onCarbsSoft: '#7A520E',
  onFatSoft: '#256B67',
  danger: '#C93C14',
  chartTarget: '#8F8589',
  /** Modal backdrop — a darkened dim, same value in both themes (a scrim
   * dims whatever's behind it regardless of the app's own light/dark mode).
   * Opaque here — the component applies the actual dimming via `opacity`,
   * not an alpha channel baked into the color (every theme color is a
   * plain 6-digit hex — see theme.test.ts). */
  scrim: '#120E10',
  /** Text/icon color for content drawn directly on `scrim` (e.g. the undo
   * toast's solid-scrim background) — a fixed light color, since `scrim`
   * itself is a fixed dark one regardless of the app's own theme. */
  onScrim: '#FFFFFF',
};

const dark = {
  text: '#F1EBED',
  background: '#120E10',
  backgroundElement: '#1B1518',
  backgroundSelected: '#3B1824',
  textSecondary: '#A89CA0',
  muted: '#251D21',
  border: '#33292D',
  primary: '#E8708F',
  primarySoft: '#3B1824',
  onPrimary: '#2B0613',
  onPrimarySoft: '#F5B0C3',
  protein: '#7FA6D6',
  carbs: '#E0B557',
  fat: '#6FC0BB',
  proteinSoft: '#21232C',
  carbsSoft: '#2F251A',
  fatSoft: '#1F2728',
  onProteinSoft: '#7FA6D6',
  onCarbsSoft: '#E0B557',
  onFatSoft: '#6FC0BB',
  danger: '#FF8A65',
  chartTarget: '#857A7F',
  scrim: '#120E10',
  onScrim: '#FFFFFF',
};

export const Colors = {
  light: {
    ...light,
    // Progress screen's per-macro charts reuse the protein/carbs/fat tokens
    // directly (not copies) so the two can never drift apart — the chart
    // and the macro's own color anywhere else in the app are always the
    // same hue.
    chart1: light.protein,
    chart2: light.carbs,
    chart3: light.fat,
  },
  dark: {
    ...dark,
    chart1: dark.protein,
    chart2: dark.carbs,
    chart3: dark.fat,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

// Weight → exact postscript name for the bundled Inter font (loaded via
// `useFonts` in the root layout; see `@expo-google-fonts/inter`) — Cyrillic-
// complete, unlike the system font on some Android builds. Covers every
// `fontWeight` used by `themed-text.tsx`'s styles except `code`, which stays
// on the platform monospace font (`Fonts.mono` below) regardless.
export const InterFontFamily = {
  400: 'Inter_400Regular',
  500: 'Inter_500Medium',
  600: 'Inter_600SemiBold',
} as const;

export function interFont(weight: keyof typeof InterFontFamily) {
  return { fontFamily: InterFontFamily[weight], fontWeight: weight } as const;
}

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

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const Layout = {
  screenPadding: 20,
  cardGap: 12,
  cardPadding: 16,
  cardPaddingLarge: 20,
  minTouch: 44,
  controlHeight: 48,
  controlHeightSmall: 40,
} as const;

// iOS's native bottom tabs (expo-router/native-tabs) already grow
// useSafeAreaInsets().bottom to clear the tab bar — a screen's own
// SafeAreaView picks that up automatically, so adding tab-bar height again
// here would double it. Android's native tabs don't extend the inset the
// same way, so it still needs to be accounted for manually.
export const BottomTabInset = Platform.select({ ios: 0, android: 80 }) ?? 0;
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

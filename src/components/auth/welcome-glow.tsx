import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useEffectiveColorScheme } from '@/hooks/use-effective-color-scheme';
import { useTheme } from '@/hooks/use-theme';

const RADIUS_RATIO = 0.7;
const CENTER_X_RATIO = 0.8;
const CENTER_Y_RATIO = 0.18;
const LIGHT_OPACITY = 0.28;
const DARK_OPACITY = 0.22;

/** A soft, purely decorative radial glow behind the welcome screen's
 * content — `react-native-svg` only (no blur library), `userSpaceOnUse` so
 * the gradient's center/radius are real pixel values tied to the actual
 * window size, not the 0..1 object-bounding-box fractions SVG defaults to. */
export function WelcomeGlow() {
  const { width, height } = useWindowDimensions();
  const theme = useTheme();
  const colorScheme = useEffectiveColorScheme();
  const opacity = colorScheme === 'dark' ? DARK_OPACITY : LIGHT_OPACITY;

  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width={width}
      height={height}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient
          id="welcomeGlow"
          cx={width * CENTER_X_RATIO}
          cy={height * CENTER_Y_RATIO}
          r={width * RADIUS_RATIO}
          gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor={theme.primary} stopOpacity={opacity} />
          <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#welcomeGlow)" />
    </Svg>
  );
}

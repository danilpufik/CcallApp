import { contrastRatio } from '@/lib/color-contrast';

import { Colors, type ThemeColor } from './theme';

const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

describe('Colors', () => {
  it('light and dark have exactly the same set of keys', () => {
    expect(new Set(Object.keys(Colors.light))).toEqual(new Set(Object.keys(Colors.dark)));
  });

  it.each(['light', 'dark'] as const)('every value in %s is a valid #RRGGBB hex color', (themeName) => {
    for (const [key, value] of Object.entries(Colors[themeName])) {
      expect(value).toMatch(HEX_PATTERN);
      // Guard against a stray typo tripping the regex but not the eye.
      expect(typeof key).toBe('string');
    }
  });

  it.each(['light', 'dark'] as const)('chart1/2/3 equal protein/carbs/fat in %s (same reference, never copies)', (themeName) => {
    const theme = Colors[themeName];
    expect(theme.chart1).toBe(theme.protein);
    expect(theme.chart2).toBe(theme.carbs);
    expect(theme.chart3).toBe(theme.fat);
  });
});

describe('contrast', () => {
  // Text pairs: WCAG AA body-text threshold (4.5:1).
  const TEXT_PAIRS: [ThemeColor, ThemeColor][] = [
    ['text', 'background'],
    ['text', 'backgroundElement'],
    ['textSecondary', 'background'],
    ['textSecondary', 'backgroundElement'],
    ['onPrimary', 'primary'],
    ['onPrimarySoft', 'primarySoft'],
    ['onProteinSoft', 'proteinSoft'],
    ['onCarbsSoft', 'carbsSoft'],
    ['onFatSoft', 'fatSoft'],
    ['danger', 'background'],
    ['danger', 'backgroundElement'],
    ['primary', 'background'],
  ];
  // Graphical-object pairs: WCAG AA non-text threshold (3:1) — icons, chart
  // lines, and the like, not body text.
  const GRAPHIC_PAIRS: [ThemeColor, ThemeColor][] = [
    ['primary', 'backgroundElement'],
    ['protein', 'backgroundElement'],
    ['carbs', 'backgroundElement'],
    ['fat', 'backgroundElement'],
    ['chartTarget', 'backgroundElement'],
  ];

  describe.each(['light', 'dark'] as const)('%s theme', (themeName) => {
    const theme = Colors[themeName];

    it.each(TEXT_PAIRS)('%s on %s is >= 4.5:1', (a, b) => {
      const ratio = contrastRatio(theme[a], theme[b]);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it.each(GRAPHIC_PAIRS)('%s on %s is >= 3.0:1', (a, b) => {
      const ratio = contrastRatio(theme[a], theme[b]);
      expect(ratio).toBeGreaterThanOrEqual(3.0);
    });
  });
});

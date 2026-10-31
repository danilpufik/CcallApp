// WCAG 2.x relative-luminance contrast ratio — https://www.w3.org/TR/WCAG21/#contrast-minimum
// Pure, no RN/theme import, so theme.test.ts (and any future caller) can
// unit test actual token pairs without pulling in the whole component tree.

function srgbToLinear(channel255: number): number {
  const c = channel255 / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

/**
 * Contrast ratio between two #RRGGBB colors, per the WCAG formula:
 * (L_lighter + 0.05) / (L_darker + 0.05). Order of arguments doesn't
 * matter — the lighter color is always the numerator. Identical colors
 * give exactly 1; black vs white gives exactly 21.
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

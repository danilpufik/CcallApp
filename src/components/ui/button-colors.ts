import type { Colors } from '@/constants/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'destructive';

export interface ButtonColors {
  background: string;
  text: string;
  /** null = no border (the background alone defines the shape). */
  borderColor: string | null;
}

type Theme = typeof Colors.light;

/**
 * Pure color lookup for each Button variant — kept separate from the
 * component so the variant matrix can be unit tested without rendering
 * anything. `disabled` doesn't change which tokens are picked (greying out
 * is handled by the component's opacity, not a color swap) — it's still a
 * parameter so the function's contract matches what the component actually
 * needs to decide, and so a future variant-specific disabled treatment has
 * somewhere to live without changing callers.
 */
export function getButtonColors(variant: ButtonVariant, _disabled: boolean, theme: Theme): ButtonColors {
  switch (variant) {
    case 'primary':
      return { background: theme.primary, text: theme.onPrimary, borderColor: null };
    case 'secondary':
      return { background: theme.backgroundElement, text: theme.text, borderColor: theme.border };
    case 'soft':
      return { background: theme.primarySoft, text: theme.onPrimarySoft, borderColor: null };
    case 'ghost':
      return { background: 'transparent', text: theme.primary, borderColor: null };
    case 'danger':
      return { background: 'transparent', text: theme.danger, borderColor: null };
    case 'destructive':
      return { background: theme.danger, text: theme.onPrimary, borderColor: null };
  }
}

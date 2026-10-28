import type { ShoppingItem } from './aggregate';

export interface BuildShareTextArgs {
  title: string;
  items: ShoppingItem[];
  checked: ReadonlySet<string>;
  formatAmount: (item: ShoppingItem) => string;
}

/**
 * Builds the plain-text message for Share.share()/clipboard. Only
 * UNCHECKED items are listed (an already-bought item has nothing left to
 * shop for). Returns null — not an empty-ish string — when there's nothing
 * to share (list empty, or everything already checked), so the caller can
 * disable the Share button entirely rather than sharing a title with no
 * items under it.
 */
export function buildShareText({ title, items, checked, formatAmount }: BuildShareTextArgs): string | null {
  const unchecked = items.filter((item) => !checked.has(item.key));
  if (unchecked.length === 0) {
    return null;
  }
  const lines = unchecked.map((item) => `- ${item.name} — ${formatAmount(item)}`);
  return [title, ...lines].join('\n');
}

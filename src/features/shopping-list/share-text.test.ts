import type { ShoppingItem } from './aggregate';
import { buildShareText } from './share-text';

const ITEMS: ShoppingItem[] = [
  { key: 'flour|g', name: 'Flour', unit: 'g', amount: 350 },
  { key: 'egg|piece', name: 'Egg', unit: 'piece', amount: 2 },
];

function formatAmount(item: ShoppingItem): string {
  return item.unit === 'g' ? `${item.amount} g` : `${item.amount} pc`;
}

describe('buildShareText', () => {
  it('builds a title line followed by one line per unchecked item', () => {
    const text = buildShareText({ title: 'Shopping list', items: ITEMS, checked: new Set(), formatAmount });
    expect(text).toBe('Shopping list\n- Flour — 350 g\n- Egg — 2 pc');
  });

  it('excludes checked items from the output', () => {
    const text = buildShareText({ title: 'Shopping list', items: ITEMS, checked: new Set(['flour|g']), formatAmount });
    expect(text).toBe('Shopping list\n- Egg — 2 pc');
  });

  it('returns null when every item is checked', () => {
    const text = buildShareText({ title: 'Shopping list', items: ITEMS, checked: new Set(['flour|g', 'egg|piece']), formatAmount });
    expect(text).toBeNull();
  });

  it('returns null for an empty item list', () => {
    const text = buildShareText({ title: 'Shopping list', items: [], checked: new Set(), formatAmount });
    expect(text).toBeNull();
  });
});

import type { TFunction } from 'i18next';

import type { ShoppingItem } from './aggregate';

/**
 * "350 г" for grams, "2.5 шт." for pieces. Grams reuse the existing
 * common.grams key; pieces use shoppingList.pieceUnitShort — a NEW key,
 * because the only existing piece-unit label (recipes.unitPieces, "Штуки")
 * is a full inflected word, not an invariant abbreviation, and would
 * otherwise read grammatically wrong for a fractional count (e.g.
 * "2.5 штуки" is fine, but see the report for why an abbreviation was
 * chosen instead of reusing it as-is).
 * No manual trailing-zero stripping needed: amount was already rounded to
 * at most 2 decimals in aggregate.ts, so e.g. 2.5 stringifies as "2.5" and
 * 2 as "2" without any extra formatting.
 */
export function formatAmount(item: ShoppingItem, t: TFunction): string {
  if (item.unit === 'g') {
    return `${item.amount} ${t('common.grams')}`;
  }
  return `${item.amount} ${t('shoppingList.pieceUnitShort')}`;
}

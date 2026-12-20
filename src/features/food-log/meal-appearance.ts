import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import type { ThemeColor } from '@/constants/theme';

import type { MealType } from './use-today-food-logs';

export type MealAppearance = {
  /** Icon-circle fill. */
  softToken: ThemeColor;
  /** Icon tint, readable on `softToken`. */
  onSoftToken: ThemeColor;
  icon: { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol };
};

const MEAL_APPEARANCE: Record<MealType, MealAppearance> = {
  breakfast: { softToken: 'carbsSoft', onSoftToken: 'onCarbsSoft', icon: { ios: 'sunrise.fill', android: 'wb_twilight', web: 'wb_twilight' } },
  lunch: { softToken: 'fatSoft', onSoftToken: 'onFatSoft', icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' } },
  dinner: { softToken: 'proteinSoft', onSoftToken: 'onProteinSoft', icon: { ios: 'moon.fill', android: 'bedtime', web: 'bedtime' } },
  snack: { softToken: 'primarySoft', onSoftToken: 'onPrimarySoft', icon: { ios: 'carrot.fill', android: 'nutrition', web: 'nutrition' } },
};

/** A neutral stand-in for a `meal_type` outside the known 4 — `MealType`
 * itself rules this out at compile time, but the value ultimately comes
 * from stored data, so this stays defensive at runtime. */
const FALLBACK_APPEARANCE: MealAppearance = {
  softToken: 'primarySoft',
  onSoftToken: 'onPrimarySoft',
  icon: { ios: 'circle.fill', android: 'circle', web: 'circle' },
};

export function resolveMealAppearance(meal: MealType): MealAppearance {
  return MEAL_APPEARANCE[meal] ?? FALLBACK_APPEARANCE;
}

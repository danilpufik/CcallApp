import { flOzToMl, mlToFlOz } from '@/lib/units';
import { getWaterGoalMl, WATER_QUICK_ADD_IMPERIAL_FL_OZ, WATER_QUICK_ADD_METRIC_ML } from '@/lib/water';

export interface WaterQuickAmount {
  displayValue: number;
  amountMl: number;
}

export interface WaterView {
  isImperial: boolean;
  totalMl: number;
  goalMl: number;
  consumedDisplay: number;
  goalDisplay: number;
  /** 'ml' is a marker, not a translated string — the caller resolves it to
   * `t('common.ml')`; 'fl oz' has no translation (matches the old
   * water-card.tsx behavior exactly). */
  unitLabel: 'ml' | 'fl oz';
  quickAmounts: WaterQuickAmount[];
}

/** Pure math extracted verbatim from the old water-card.tsx — same
 * rounding, same quick-amount source lists, same imperial/metric branching. */
export function buildWaterView(
  profile: { units_preference: string; water_goal_ml?: number | null; weight_kg: number },
  entries: { amount_ml: number }[]
): WaterView {
  const isImperial = profile.units_preference === 'imperial';
  const totalMl = entries.reduce((sum, entry) => sum + entry.amount_ml, 0);
  const goalMl = getWaterGoalMl(profile);

  const consumedDisplay = isImperial ? Math.round(mlToFlOz(totalMl)) : totalMl;
  const goalDisplay = isImperial ? Math.round(mlToFlOz(goalMl)) : goalMl;
  const unitLabel: 'ml' | 'fl oz' = isImperial ? 'fl oz' : 'ml';

  const quickAmounts: WaterQuickAmount[] = isImperial
    ? WATER_QUICK_ADD_IMPERIAL_FL_OZ.map((flOz) => ({ displayValue: flOz, amountMl: Math.round(flOzToMl(flOz)) }))
    : WATER_QUICK_ADD_METRIC_ML.map((ml) => ({ displayValue: ml, amountMl: ml }));

  return { isImperial, totalMl, goalMl, consumedDisplay, goalDisplay, unitLabel, quickAmounts };
}

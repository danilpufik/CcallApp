export interface MacroTargetsProfile {
  daily_protein_g: number;
  daily_carbs_g: number;
  daily_fat_g: number;
  protein_target_g?: number | null;
  carbs_target_g?: number | null;
  fat_target_g?: number | null;
}

export interface MacroTargets {
  proteinG: number;
  carbsG: number;
  fatG: number;
  proteinIsManual: boolean;
  carbsIsManual: boolean;
  fatIsManual: boolean;
}

/** Each macro is either the manual override (when set) or the existing
 * auto-calculated column — the same value `calculateCalorieTargets`
 * already wrote there the last time the plan was (re)calculated. This
 * never recomputes that formula itself. */
export function resolveMacroTargets(profile: MacroTargetsProfile): MacroTargets {
  const protein = profile.protein_target_g ?? null;
  const carbs = profile.carbs_target_g ?? null;
  const fat = profile.fat_target_g ?? null;
  return {
    proteinG: protein ?? profile.daily_protein_g,
    carbsG: carbs ?? profile.daily_carbs_g,
    fatG: fat ?? profile.daily_fat_g,
    proteinIsManual: protein !== null,
    carbsIsManual: carbs !== null,
    fatIsManual: fat !== null,
  };
}

/** Signed percent difference between the macros' own calorie total
 * (4·P + 4·C + 9·F) and `calorieTarget` — positive means the macros add up
 * to MORE calories than the target. 0 when there's no calorie target to
 * compare against (avoids a division by zero). */
export function macroKcalMismatch(targets: Pick<MacroTargets, 'proteinG' | 'carbsG' | 'fatG'>, calorieTarget: number): number {
  if (calorieTarget <= 0) {
    return 0;
  }
  const macroKcal = targets.proteinG * 4 + targets.carbsG * 4 + targets.fatG * 9;
  return ((macroKcal - calorieTarget) / calorieTarget) * 100;
}

export type MacroTargetParseResult = { ok: true; value: number | null } | { ok: false };

/** Empty text is a valid, deliberate "clear the override" input — it
 * parses to `value: null` (meaning "go back to automatic"), not a parse
 * error. Matches this app's `numeric(5,1)` columns: comma or dot, at most
 * one digit after it. */
export function parseMacroTarget(text: string): MacroTargetParseResult {
  if (text.trim() === '') {
    return { ok: true, value: null };
  }
  const normalized = text.replace(',', '.');
  if (!/^\d+(\.\d)?$/.test(normalized)) {
    return { ok: false };
  }
  const value = parseFloat(normalized);
  if (value <= 0 || value > 1000) {
    return { ok: false };
  }
  return { ok: true, value };
}

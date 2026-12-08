import { macroKcalMismatch, parseMacroTarget, resolveMacroTargets } from './macro-targets';

const baseProfile = { daily_protein_g: 120, daily_carbs_g: 200, daily_fat_g: 60 };

describe('resolveMacroTargets', () => {
  it('uses the auto (daily_*_g) value when no override is set', () => {
    const result = resolveMacroTargets(baseProfile);
    expect(result).toEqual({
      proteinG: 120,
      carbsG: 200,
      fatG: 60,
      proteinIsManual: false,
      carbsIsManual: false,
      fatIsManual: false,
    });
  });

  it('treats an explicit null override the same as an absent one', () => {
    const result = resolveMacroTargets({ ...baseProfile, protein_target_g: null, carbs_target_g: null, fat_target_g: null });
    expect(result.proteinIsManual).toBe(false);
    expect(result.proteinG).toBe(120);
  });

  it('uses the manual override when set, independently per macro', () => {
    const result = resolveMacroTargets({ ...baseProfile, protein_target_g: 150, fat_target_g: 50 });
    expect(result).toEqual({
      proteinG: 150,
      carbsG: 200,
      fatG: 50,
      proteinIsManual: true,
      carbsIsManual: false,
      fatIsManual: true,
    });
  });
});

describe('macroKcalMismatch', () => {
  it('is 0 when the macros add up exactly to the calorie target', () => {
    // 100*4 + 100*4 + 20*9 = 980, target 980 -> 0%
    expect(macroKcalMismatch({ proteinG: 100, carbsG: 100, fatG: 20 }, 980)).toBeCloseTo(0);
  });

  it('is positive when the macros add up to more than the target', () => {
    // 150*4 + 150*4 + 50*9 = 1650, target 1000 -> +65%
    expect(macroKcalMismatch({ proteinG: 150, carbsG: 150, fatG: 50 }, 1000)).toBeCloseTo(65);
  });

  it('is negative when the macros add up to less than the target', () => {
    // 50*4 + 50*4 + 10*9 = 490, target 1000 -> -51%
    expect(macroKcalMismatch({ proteinG: 50, carbsG: 50, fatG: 10 }, 1000)).toBeCloseTo(-51);
  });

  it('is 0 when there is no calorie target (avoids division by zero)', () => {
    expect(macroKcalMismatch({ proteinG: 100, carbsG: 100, fatG: 20 }, 0)).toBe(0);
    expect(macroKcalMismatch({ proteinG: 100, carbsG: 100, fatG: 20 }, -100)).toBe(0);
  });
});

describe('parseMacroTarget', () => {
  it('parses empty text as a valid null (clears the override, goes back to auto)', () => {
    expect(parseMacroTarget('')).toEqual({ ok: true, value: null });
    expect(parseMacroTarget('   ')).toEqual({ ok: true, value: null });
  });

  it('parses a plain integer', () => {
    expect(parseMacroTarget('150')).toEqual({ ok: true, value: 150 });
  });

  it('accepts a comma or dot decimal separator with one digit', () => {
    expect(parseMacroTarget('150,5')).toEqual({ ok: true, value: 150.5 });
    expect(parseMacroTarget('150.5')).toEqual({ ok: true, value: 150.5 });
  });

  it('rejects non-numeric text', () => {
    expect(parseMacroTarget('abc')).toEqual({ ok: false });
  });

  it('rejects zero and negative values', () => {
    expect(parseMacroTarget('0')).toEqual({ ok: false });
    expect(parseMacroTarget('-5')).toEqual({ ok: false });
  });

  it('rejects values above 1000', () => {
    expect(parseMacroTarget('1000')).toEqual({ ok: true, value: 1000 });
    expect(parseMacroTarget('1000.1')).toEqual({ ok: false });
    expect(parseMacroTarget('1001')).toEqual({ ok: false });
  });

  it('rejects more than one decimal digit', () => {
    expect(parseMacroTarget('150.55')).toEqual({ ok: false });
  });
});

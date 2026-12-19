import {
  itemsToLogInputs,
  parseMealTemplateItems,
  parseMealTemplateRow,
  templateFromLogEntries,
  templateTotals,
  validateTemplateName,
  type MealTemplateItem,
} from './meal-template';

function logEntry(overrides: Partial<{ name: string; calories: number; protein_g: number; carbs_g: number; fat_g: number }> = {}) {
  return { name: 'Oatmeal', calories: 250, protein_g: 8.3, carbs_g: 40.1, fat_g: 5.7, ...overrides };
}

describe('validateTemplateName', () => {
  it('trims and accepts a normal name', () => {
    expect(validateTemplateName('  Breakfast  ')).toEqual({ ok: true, value: 'Breakfast' });
  });

  it('rejects an empty (or whitespace-only) name', () => {
    expect(validateTemplateName('')).toEqual({ ok: false });
    expect(validateTemplateName('   ')).toEqual({ ok: false });
  });

  it('rejects a name longer than 60 characters after trim', () => {
    const tooLong = 'a'.repeat(61);
    expect(validateTemplateName(`  ${tooLong}  `)).toEqual({ ok: false });
    expect(validateTemplateName('a'.repeat(60))).toEqual({ ok: true, value: 'a'.repeat(60) });
  });
});

describe('templateFromLogEntries', () => {
  it('maps a food_logs entry to a template item, dropping id/date/meal_type', () => {
    const draft = templateFromLogEntries([logEntry({ name: 'Oatmeal', calories: 250, protein_g: 8.3, carbs_g: 40.1, fat_g: 5.7 })], 'Breakfast');
    expect(draft).toEqual({ name: 'Breakfast', items: [{ name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.7 }] });
  });

  it('rounds calories to an integer and macros to 1 decimal', () => {
    const draft = templateFromLogEntries([logEntry({ calories: 249.6, protein_g: 8.34, carbs_g: 40.06, fat_g: 5.75 })], 'Breakfast');
    expect(draft.items[0]).toEqual({ name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.8 });
  });

  it('drops entries with an empty name', () => {
    const draft = templateFromLogEntries([logEntry({ name: '   ' })], 'Breakfast');
    expect(draft.items).toEqual([]);
  });

  it('drops entries with a non-finite or negative macro', () => {
    const draft = templateFromLogEntries(
      [logEntry({ calories: NaN }), logEntry({ protein_g: -1 }), logEntry({ carbs_g: Infinity })],
      'Breakfast'
    );
    expect(draft.items).toEqual([]);
  });

  it('trims the template name', () => {
    const draft = templateFromLogEntries([logEntry()], '  Breakfast  ');
    expect(draft.name).toBe('Breakfast');
  });

  it('returns an empty items array for an empty input', () => {
    expect(templateFromLogEntries([], 'Breakfast')).toEqual({ name: 'Breakfast', items: [] });
  });

  it('never mutates the input entries array', () => {
    const entries = [logEntry(), logEntry({ name: 'Toast' })];
    const snapshot = JSON.parse(JSON.stringify(entries));
    templateFromLogEntries(entries, 'Breakfast');
    expect(entries).toEqual(snapshot);
  });
});

describe('templateTotals', () => {
  const items: MealTemplateItem[] = [
    { name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.7 },
    { name: 'Egg', calories: 78, proteinG: 6.3, carbsG: 0.6, fatG: 5.3 },
  ];

  it('sums calories and macros across all items', () => {
    expect(templateTotals(items)).toEqual({ calories: 328, proteinG: 14.6, carbsG: 40.7, fatG: 11.0 });
  });

  it('returns all zeros for an empty item list', () => {
    expect(templateTotals([])).toEqual({ calories: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });

  it('rounds once at the end rather than accumulating rounding error', () => {
    // Three items whose exact macro sum (0.05 * 3 = 0.15) would round to
    // 0.2 if rounded as a whole, but to 0.3 if each were rounded to 0.1
    // first and then summed — this only passes with "round once, at the
    // end".
    const threeThirds: MealTemplateItem[] = [
      { name: 'a', calories: 10, proteinG: 0.05, carbsG: 0, fatG: 0 },
      { name: 'b', calories: 10, proteinG: 0.05, carbsG: 0, fatG: 0 },
      { name: 'c', calories: 10, proteinG: 0.05, carbsG: 0, fatG: 0 },
    ];
    expect(templateTotals(threeThirds).proteinG).toBeCloseTo(0.2, 5);
  });

  it('never mutates the input items array', () => {
    const copy = JSON.parse(JSON.stringify(items));
    templateTotals(items);
    expect(items).toEqual(copy);
  });
});

describe('itemsToLogInputs', () => {
  const items: MealTemplateItem[] = [
    { name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.7 },
    { name: 'Egg', calories: 78, proteinG: 6.3, carbsG: 0.6, fatG: 5.3 },
  ];

  it('maps every item into a food_logs-shaped input for the given meal type', () => {
    expect(itemsToLogInputs(items, 'breakfast')).toEqual([
      { meal_type: 'breakfast', name: 'Oatmeal', calories: 250, protein_g: 8.3, carbs_g: 40.1, fat_g: 5.7 },
      { meal_type: 'breakfast', name: 'Egg', calories: 78, protein_g: 6.3, carbs_g: 0.6, fat_g: 5.3 },
    ]);
  });

  it('returns an empty array for an empty template', () => {
    expect(itemsToLogInputs([], 'lunch')).toEqual([]);
  });

  it('never mutates the input items array', () => {
    const copy = JSON.parse(JSON.stringify(items));
    itemsToLogInputs(items, 'dinner');
    expect(items).toEqual(copy);
  });
});

describe('parseMealTemplateItems', () => {
  it('parses a valid array of items', () => {
    const raw = [{ name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.7 }];
    expect(parseMealTemplateItems(raw)).toEqual([{ name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.7 }]);
  });

  it('drops a malformed element without crashing', () => {
    const raw = [{ name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.7 }, { name: '' }, null, 'garbage'];
    expect(parseMealTemplateItems(raw)).toEqual([{ name: 'Oatmeal', calories: 250, proteinG: 8.3, carbsG: 40.1, fatG: 5.7 }]);
  });

  it('returns an empty array for non-array input', () => {
    expect(parseMealTemplateItems(null)).toEqual([]);
    expect(parseMealTemplateItems('not an array')).toEqual([]);
  });
});

describe('parseMealTemplateRow', () => {
  it('parses a valid row', () => {
    const row = { id: 'abc', user_id: 'u1', name: 'Breakfast', created_at: '2026-01-01T00:00:00Z', items: [] };
    expect(parseMealTemplateRow(row)).toEqual({ id: 'abc', name: 'Breakfast', items: [], createdAt: '2026-01-01T00:00:00Z' });
  });

  it('returns null for a row missing required fields', () => {
    expect(parseMealTemplateRow({ name: 'Breakfast' })).toBeNull();
    expect(parseMealTemplateRow(null)).toBeNull();
  });
});

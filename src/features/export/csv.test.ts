import { BODY_MEASUREMENT_CSV_COLUMNS, bodyMeasurementsToRows, FOOD_LOG_CSV_COLUMNS, foodLogsToRows, toCsv, WEIGHT_LOG_CSV_COLUMNS, weightLogsToRows } from './csv';

type Row = { a: string; b: string | number };
const columns = [
  { header: 'a', value: (row: Row) => row.a },
  { header: 'b', value: (row: Row) => row.b },
];

describe('toCsv', () => {
  it('has a UTF-8 BOM followed by the header line', () => {
    const csv = toCsv<Row>([], columns);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toBe('﻿a,b\r\n');
  });

  it('is just the header line for an empty row set', () => {
    const csv = toCsv<Row>([], columns);
    const lines = csv.replace('﻿', '').split('\r\n').filter(Boolean);
    expect(lines).toEqual(['a,b']);
  });

  it('quotes a cell containing a comma', () => {
    const csv = toCsv<Row>([{ a: 'x,y', b: 1 }], columns);
    expect(csv).toContain('"x,y",1');
  });

  it('quotes and doubles embedded quotes', () => {
    const csv = toCsv<Row>([{ a: 'say "hi"', b: 1 }], columns);
    expect(csv).toContain('"say ""hi""",1');
  });

  it('quotes a cell containing a newline', () => {
    const csv = toCsv<Row>([{ a: 'line1\nline2', b: 1 }], columns);
    expect(csv).toContain('"line1\nline2",1');
  });

  it('keeps Cyrillic text untouched (no escaping needed beyond the BOM)', () => {
    const csv = toCsv<Row>([{ a: 'Борщ', b: 2 }], columns);
    expect(csv).toContain('Борщ,2');
  });

  it('prefixes a cell starting with = with a single quote (formula injection guard)', () => {
    const csv = toCsv<Row>([{ a: '=HYPERLINK("http://evil")', b: 1 }], columns);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")",1`);
  });

  it.each(['+1+1', '-1+1', '@mentioned'])('guards a cell starting with +/-/@', (value) => {
    const csv = toCsv<Row>([{ a: value, b: 1 }], columns);
    expect(csv).toContain(`'${value},1`);
  });

  it('guards and quotes a cell starting with @ that also contains a comma', () => {
    const csv = toCsv<Row>([{ a: '@SUM(1,1)', b: 1 }], columns);
    expect(csv).toContain(`"'@SUM(1,1)",1`);
  });

  it('does not guard a cell that merely contains = in the middle', () => {
    const csv = toCsv<Row>([{ a: 'a=b', b: 1 }], columns);
    expect(csv).toContain('a=b,1');
  });

  it('prefixes a cell starting with a tab, but does not need quotes for the tab alone', () => {
    const csv = toCsv<Row>([{ a: '\tfoo', b: 1 }], columns);
    expect(csv).toContain("'\tfoo,1");
  });

  it('prefixes a cell starting with a carriage return AND quotes it (the guarded \\r still needs escaping)', () => {
    const csv = toCsv<Row>([{ a: '\rfoo', b: 1 }], columns);
    expect(csv).toContain(`"'\rfoo",1`);
  });

  it('quotes a cell containing a carriage return anywhere, not just at the start', () => {
    const csv = toCsv<Row>([{ a: 'foo\rbar', b: 1 }], columns);
    expect(csv).toContain('"foo\rbar",1');
  });
});

describe('foodLogsToRows / FOOD_LOG_CSV_COLUMNS', () => {
  it('maps a food log to date/meal/name/calories/protein/carbs/fat', () => {
    const rows = foodLogsToRows([
      {
        id: '1',
        user_id: 'u',
        date: '2026-12-08',
        meal_type: 'lunch',
        name: 'Rice',
        calories: 200,
        protein_g: 4,
        carbs_g: 44,
        fat_g: 1,
        created_at: '2026-12-08T12:00:00Z',
      },
    ]);
    const csv = toCsv(rows, FOOD_LOG_CSV_COLUMNS);
    expect(csv).toContain('date,meal,name,calories,protein,carbs,fat');
    expect(csv).toContain('2026-12-08,lunch,Rice,200,4,44,1');
  });
});

describe('weightLogsToRows / WEIGHT_LOG_CSV_COLUMNS', () => {
  it('maps a weight log to date/weight_kg', () => {
    const rows = weightLogsToRows([{ id: '1', user_id: 'u', date: '2026-12-08', weight_kg: 70.5, created_at: '2026-12-08T12:00:00Z' }]);
    const csv = toCsv(rows, WEIGHT_LOG_CSV_COLUMNS);
    expect(csv).toContain('date,weight_kg');
    expect(csv).toContain('2026-12-08,70.5');
  });
});

describe('bodyMeasurementsToRows / BODY_MEASUREMENT_CSV_COLUMNS', () => {
  it('maps a body measurement to date/waist_cm/hips_cm/chest_cm', () => {
    const rows = bodyMeasurementsToRows([
      { id: '1', user_id: 'u', date: '2026-12-08', waist_cm: 80.5, hips_cm: 95, chest_cm: null, created_at: '2026-12-08T12:00:00Z' },
    ]);
    const csv = toCsv(rows, BODY_MEASUREMENT_CSV_COLUMNS);
    expect(csv).toContain('date,waist_cm,hips_cm,chest_cm');
    expect(csv).toContain('2026-12-08,80.5,95,');
  });
});

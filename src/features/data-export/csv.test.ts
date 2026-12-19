import { toCsv, withUtf8Bom, type CsvColumn } from './csv';

type Row = { name: string; calories: number; note: string | null; active: boolean };

const COLUMNS: CsvColumn<Row>[] = [
  { header: 'name', value: (row) => row.name },
  { header: 'calories', value: (row) => row.calories },
  { header: 'note', value: (row) => row.note },
  { header: 'active', value: (row) => row.active },
];

describe('toCsv', () => {
  it('writes a header line and one line per row, CRLF-terminated', () => {
    const csv = toCsv(COLUMNS, [{ name: 'Apple', calories: 52, note: null, active: true }]);
    expect(csv).toBe('name,calories,note,active\r\nApple,52,,true\r\n');
  });

  it('escapes a comma in a cell', () => {
    const csv = toCsv(COLUMNS, [{ name: 'Apple, red', calories: 52, note: null, active: true }]);
    expect(csv).toContain('"Apple, red"');
  });

  it('escapes a double quote by doubling it', () => {
    const csv = toCsv(COLUMNS, [{ name: 'The "best" apple', calories: 52, note: null, active: true }]);
    expect(csv).toContain('"The ""best"" apple"');
  });

  it('escapes an embedded newline', () => {
    const csv = toCsv(COLUMNS, [{ name: 'Apple\nPie', calories: 52, note: null, active: true }]);
    expect(csv).toContain('"Apple\nPie"');
  });

  it('turns null/undefined into an empty cell', () => {
    const csv = toCsv(COLUMNS, [{ name: 'Apple', calories: 52, note: null, active: false }]);
    const [, dataLine] = csv.split('\r\n');
    expect(dataLine).toBe('Apple,52,,false');
  });

  it('prefixes a formula-looking text cell with a single quote', () => {
    const cases: [string, string][] = [
      ['=1+1', "'=1+1"],
      ['+5', "'+5"],
      ['-shady', "'-shady"],
      ['@cmd', "'@cmd"],
    ];
    for (const [input, expected] of cases) {
      const csv = toCsv(COLUMNS, [{ name: input, calories: 1, note: null, active: true }]);
      const [, dataLine] = csv.split('\r\n');
      expect(dataLine.startsWith(expected)).toBe(true);
    }
  });

  it('never guards a negative number — it stays a plain numeric cell', () => {
    const csv = toCsv(COLUMNS, [{ name: 'Apple', calories: -5, note: null, active: true }]);
    const [, dataLine] = csv.split('\r\n');
    expect(dataLine).toBe('Apple,-5,,true');
  });

  it('keeps column order stable, independent of row key order', () => {
    const csv = toCsv(COLUMNS, [{ active: true, note: 'x', calories: 1, name: 'Apple' } as Row]);
    expect(csv.split('\r\n')[0]).toBe('name,calories,note,active');
  });

  it('produces no rows (just the header) for an empty input', () => {
    const csv = toCsv(COLUMNS, []);
    expect(csv).toBe('name,calories,note,active\r\n');
  });

  it('is deterministic for the same input', () => {
    const rows = [{ name: 'Apple', calories: 52, note: 'fresh', active: true }];
    expect(toCsv(COLUMNS, rows)).toBe(toCsv(COLUMNS, rows));
  });
});

describe('withUtf8Bom', () => {
  it('prepends the UTF-8 BOM character', () => {
    expect(withUtf8Bom('a,b\r\n')).toBe('﻿a,b\r\n');
  });
});

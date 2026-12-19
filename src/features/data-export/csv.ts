export interface CsvColumn<T> {
  header: string;
  /** `number`/`boolean` cells are never formula-guarded or quoted — only a
   * `string` cell can start with user/OFF-supplied text. */
  value: (row: T) => string | number | boolean | null | undefined;
}

/** Guards a single text cell against CSV/spreadsheet formula injection —
 * Excel and Sheets treat a cell starting with `=`, `+`, `-`, `@` (or a
 * leading tab/CR) as a formula when the file is opened, so a stray
 * `=HYPERLINK(...)` in e.g. a food name could execute. Prefixing with `'`
 * forces it back to plain text; applied before quote/comma/newline
 * escaping below. Never applied to numeric/boolean cells (a negative
 * number like `-5` is real data, not a formula attempt). */
function guardFormulaInjection(raw: string): string {
  return /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
}

function cellToText(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) {
    return '';
  }
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? String(raw) : '';
  }
  if (typeof raw === 'boolean') {
    return raw ? 'true' : 'false';
  }
  return guardFormulaInjection(raw);
}

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const text = cellToText(raw);
  const needsQuotes = /[",\r\n]/.test(text);
  return needsQuotes ? `"${text.replace(/"/g, '""')}"` : text;
}

/** `columns`/`rows` → a CSV string — header line + one line per row,
 * `,` separator, `\r\n` line endings (the de-facto CSV standard, and what
 * Excel expects). No BOM here — see `withUtf8Bom`. */
export function toCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const headerLine = columns.map((column) => escapeCsvCell(column.header)).join(',');
  const lines = rows.map((row) => columns.map((column) => escapeCsvCell(column.value(row))).join(','));
  return [headerLine, ...lines].map((line) => line + '\r\n').join('');
}

/** Prepends the UTF-8 byte-order-mark — without it, Excel guesses a legacy
 * codepage for the file and renders Cyrillic (food names, etc.) as
 * mojibake instead of reading it as UTF-8. */
export function withUtf8Bom(csv: string): string {
  return '﻿' + csv;
}

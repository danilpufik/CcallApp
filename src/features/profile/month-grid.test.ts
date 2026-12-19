import { buildMonthGrid } from './month-grid';

describe('buildMonthGrid', () => {
  it('returns exactly `days` cells ending at today', () => {
    const cells = buildMonthGrid([], '2026-01-30', 30);
    expect(cells).toHaveLength(30);
    expect(cells[cells.length - 1]!.date).toBe('2026-01-30');
    expect(cells[0]!.date).toBe('2026-01-01');
  });

  it('marks logged dates and leaves the rest empty', () => {
    const cells = buildMonthGrid(['2026-01-05', '2026-01-10'], '2026-01-10', 10);
    const byDate = new Map(cells.map((cell) => [cell.date, cell.status]));
    expect(byDate.get('2026-01-05')).toBe('logged');
    expect(byDate.get('2026-01-10')).toBe('logged');
    expect(byDate.get('2026-01-06')).toBe('empty');
  });

  it('is oldest-first, ending exactly at today', () => {
    const cells = buildMonthGrid([], '2026-03-05', 5);
    expect(cells.map((cell) => cell.date)).toEqual(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05']);
  });

  it('handles a month/year boundary correctly', () => {
    const cells = buildMonthGrid([], '2026-01-02', 5);
    expect(cells.map((cell) => cell.date)).toEqual(['2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']);
  });

  it('is deterministic and does not mutate its inputs', () => {
    const loggedDates = ['2026-01-05'];
    const first = buildMonthGrid(loggedDates, '2026-01-10', 10);
    const second = buildMonthGrid(loggedDates, '2026-01-10', 10);
    expect(first).toEqual(second);
    expect(loggedDates).toEqual(['2026-01-05']);
  });
});

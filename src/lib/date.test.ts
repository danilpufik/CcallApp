import { addDays, formatDisplayDate, formatLongDate, getLocalDateString, parseDisplayDate, resolveWeightLogDate } from './date';

describe('getLocalDateString', () => {
  it('zero-pads single-digit months and days', () => {
    expect(getLocalDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('does not pad double-digit months and days', () => {
    expect(getLocalDateString(new Date(2026, 10, 15))).toBe('2026-11-15');
  });
});

describe('addDays', () => {
  it('crosses a month boundary', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
  });

  it('crosses a year boundary', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
  });

  it('lands on Feb 29 in a leap year', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('moves past Feb 29 into March in a leap year', () => {
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
  });

  it('goes backward from March 1 to Feb 29 in a leap year', () => {
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('skips Feb 29 in a non-leap year', () => {
    expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
  });
});

describe('formatDisplayDate', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns the hardcoded fallback for today when no t is passed', () => {
    expect(formatDisplayDate('2026-06-15')).toBe('Сьогодні');
  });

  it('returns the hardcoded fallback for yesterday when no t is passed', () => {
    expect(formatDisplayDate('2026-06-14')).toBe('Вчора');
  });

  it('calls t with the today key when t is passed', () => {
    const t = (key: string) => key;
    expect(formatDisplayDate('2026-06-15', t)).toBe('today.tabLabel');
  });

  it('calls t with the yesterday key when t is passed', () => {
    const t = (key: string) => key;
    expect(formatDisplayDate('2026-06-14', t)).toBe('today.yesterdayLabel');
  });

  it('formats any other date as dd.mm.yyyy regardless of t', () => {
    expect(formatDisplayDate('2026-06-10')).toBe('10.06.2026');
    const t = (key: string) => key;
    expect(formatDisplayDate('2026-06-10', t)).toBe('10.06.2026');
  });
});

describe('parseDisplayDate', () => {
  it('parses a DD.MM.YYYY string into YYYY-MM-DD', () => {
    expect(parseDisplayDate('5.1.2026')).toBe('2026-01-05');
    expect(parseDisplayDate('05.01.2026')).toBe('2026-01-05');
  });

  it('is null for a malformed string', () => {
    expect(parseDisplayDate('2026-01-05')).toBeNull();
    expect(parseDisplayDate('not a date')).toBeNull();
    expect(parseDisplayDate('')).toBeNull();
  });

  it('is null for a day that overflows its month instead of silently rolling over', () => {
    expect(parseDisplayDate('31.02.2026')).toBeNull();
  });

  it('accepts Feb 29 in a leap year and rejects it otherwise', () => {
    expect(parseDisplayDate('29.02.2024')).toBe('2024-02-29');
    expect(parseDisplayDate('29.02.2025')).toBeNull();
  });
});

describe('resolveWeightLogDate', () => {
  const today = '2026-06-15';

  it('resolves "today" to the given today', () => {
    expect(resolveWeightLogDate('today', '', today)).toBe(today);
  });

  it('resolves "yesterday" to one day before today', () => {
    expect(resolveWeightLogDate('yesterday', '', today)).toBe('2026-06-14');
  });

  it('resolves "other" by parsing the custom text', () => {
    expect(resolveWeightLogDate('other', '01.06.2026', today)).toBe('2026-06-01');
  });

  it('is null for "other" with an unparseable custom date', () => {
    expect(resolveWeightLogDate('other', 'garbage', today)).toBeNull();
  });

  it('is null for "other" with a future date', () => {
    expect(resolveWeightLogDate('other', '16.06.2026', today)).toBeNull();
  });

  it('accepts "other" with exactly today\'s date', () => {
    expect(resolveWeightLogDate('other', '15.06.2026', today)).toBe(today);
  });
});

describe('formatLongDate', () => {
  it('formats a weekday + month + day for English, capitalized', () => {
    expect(formatLongDate('2026-10-05', 'en')).toBe('Monday, October 5');
  });

  it('capitalizes the weekday for a locale that lowercases it by default (uk)', () => {
    expect(formatLongDate('2026-10-05', 'uk')).toBe('Понеділок, 5 жовтня');
  });

  it('does not depend on the machine local timezone', () => {
    const originalTz = process.env.TZ;
    try {
      process.env.TZ = 'Pacific/Kiritimati'; // UTC+14
      const plusFourteen = formatLongDate('2026-10-05', 'en');
      process.env.TZ = 'Etc/GMT+12'; // UTC-12
      const minusTwelve = formatLongDate('2026-10-05', 'en');
      expect(plusFourteen).toBe('Monday, October 5');
      expect(minusTwelve).toBe('Monday, October 5');
    } finally {
      process.env.TZ = originalTz;
    }
  });

  it('falls back to a dd.mm.yyyy-shaped string instead of throwing for garbage input', () => {
    expect(formatLongDate('hello world', 'en')).toBe('undefined.undefined.hello world');
  });
});

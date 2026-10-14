import { parseStoredTheme } from './theme-preference';

describe('parseStoredTheme', () => {
  it.each(['light', 'dark'] as const)('passes through a known value: %s', (value) => {
    expect(parseStoredTheme(value)).toBe(value);
  });

  it.each([null, undefined, '', 'sepia', 'Light', 'DARK'])('falls back to system for %p', (value) => {
    expect(parseStoredTheme(value)).toBe('system');
  });
});

import {
  DEFAULT_FASTING_STATE,
  elapsedMs,
  FASTING_PROTOCOL_HOURS,
  formatDuration,
  isGoalReached,
  parseFastingState,
  progressRatio,
  remainingMs,
} from './fasting';

const HOUR_MS = 60 * 60 * 1000;

describe('elapsedMs', () => {
  it('computes the elapsed time between startedAt and now', () => {
    const startedAt = new Date('2026-01-01T10:00:00.000Z').toISOString();
    const now = new Date('2026-01-01T14:00:00.000Z').getTime();
    expect(elapsedMs(startedAt, now)).toBe(4 * HOUR_MS);
  });

  it('floors negative durations at 0 (clock drift, or a startedAt in the future)', () => {
    const startedAt = new Date('2026-01-01T10:00:00.000Z').toISOString();
    const now = new Date('2026-01-01T09:00:00.000Z').getTime();
    expect(elapsedMs(startedAt, now)).toBe(0);
  });
});

describe('progressRatio', () => {
  it('is 0 at the start of a fast', () => {
    expect(progressRatio(0, 16)).toBe(0);
  });

  it('is 0.5 halfway through the protocol', () => {
    expect(progressRatio(8 * HOUR_MS, 16)).toBeCloseTo(0.5);
  });

  it('clamps at 1 once the goal is passed, never overflowing', () => {
    expect(progressRatio(20 * HOUR_MS, 16)).toBe(1);
  });

  it('is never negative for a 0-hour protocol', () => {
    expect(progressRatio(HOUR_MS, 0)).toBe(0);
  });
});

describe('remainingMs', () => {
  it('counts down toward 0', () => {
    expect(remainingMs(10 * HOUR_MS, 16)).toBe(6 * HOUR_MS);
  });

  it('floors at 0 once the goal is passed', () => {
    expect(remainingMs(20 * HOUR_MS, 16)).toBe(0);
  });
});

describe('formatDuration', () => {
  it('splits milliseconds into whole hours and minutes', () => {
    expect(formatDuration(90 * 60 * 1000)).toEqual({ hours: 1, minutes: 30 });
  });

  it('floors partial minutes', () => {
    expect(formatDuration(59 * 1000)).toEqual({ hours: 0, minutes: 0 });
  });

  it('treats a negative input as 0', () => {
    expect(formatDuration(-1000)).toEqual({ hours: 0, minutes: 0 });
  });
});

describe('isGoalReached', () => {
  it('is false before the protocol length', () => {
    expect(isGoalReached(15 * HOUR_MS, 16)).toBe(false);
  });

  it('is true exactly at the protocol length', () => {
    expect(isGoalReached(16 * HOUR_MS, 16)).toBe(true);
  });

  it('is true past the protocol length', () => {
    expect(isGoalReached(17 * HOUR_MS, 16)).toBe(true);
  });
});

describe('parseFastingState', () => {
  it('returns the default for null/non-object input', () => {
    expect(parseFastingState(null)).toEqual(DEFAULT_FASTING_STATE);
    expect(parseFastingState('nonsense')).toEqual(DEFAULT_FASTING_STATE);
    expect(parseFastingState(undefined)).toEqual(DEFAULT_FASTING_STATE);
  });

  it('round-trips a valid state', () => {
    const startedAt = new Date('2026-01-01T10:00:00.000Z').toISOString();
    expect(parseFastingState({ enabled: true, protocolHours: 18, startedAt })).toEqual({
      enabled: true,
      protocolHours: 18,
      startedAt,
    });
  });

  it('falls back to the default protocol for a value outside the allowed set', () => {
    const result = parseFastingState({ enabled: true, protocolHours: 13, startedAt: null });
    expect(result.protocolHours).toBe(DEFAULT_FASTING_STATE.protocolHours);
  });

  it('falls back to a null startedAt for an unparsable date string', () => {
    const result = parseFastingState({ enabled: true, protocolHours: 16, startedAt: 'not-a-date' });
    expect(result.startedAt).toBeNull();
  });

  it('accepts every protocol in the allowed set', () => {
    for (const protocolHours of FASTING_PROTOCOL_HOURS) {
      expect(parseFastingState({ enabled: false, protocolHours, startedAt: null }).protocolHours).toBe(protocolHours);
    }
  });
});

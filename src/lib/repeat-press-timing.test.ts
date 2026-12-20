import {
  nextRepeatDelayMs,
  REPEAT_FAST_INTERVAL_MS,
  REPEAT_HAPTIC_MIN_INTERVAL_MS,
  REPEAT_TURBO_AFTER_TICKS,
  REPEAT_TURBO_INTERVAL_MS,
  shouldFireHaptic,
} from './repeat-press-timing';

describe('nextRepeatDelayMs', () => {
  it('uses the fast interval before the turbo threshold', () => {
    expect(nextRepeatDelayMs(1)).toBe(REPEAT_FAST_INTERVAL_MS);
    expect(nextRepeatDelayMs(REPEAT_TURBO_AFTER_TICKS - 1)).toBe(REPEAT_FAST_INTERVAL_MS);
  });

  it('switches to the turbo interval at and after the threshold', () => {
    expect(nextRepeatDelayMs(REPEAT_TURBO_AFTER_TICKS)).toBe(REPEAT_TURBO_INTERVAL_MS);
    expect(nextRepeatDelayMs(REPEAT_TURBO_AFTER_TICKS + 5)).toBe(REPEAT_TURBO_INTERVAL_MS);
  });
});

describe('shouldFireHaptic', () => {
  it('allows a haptic once enough time has passed', () => {
    expect(shouldFireHaptic(0, REPEAT_HAPTIC_MIN_INTERVAL_MS)).toBe(true);
    expect(shouldFireHaptic(0, REPEAT_HAPTIC_MIN_INTERVAL_MS + 50)).toBe(true);
  });

  it('throttles a haptic fired too soon after the last one', () => {
    expect(shouldFireHaptic(1000, 1050)).toBe(false);
    expect(shouldFireHaptic(1000, 1000)).toBe(false);
  });
});

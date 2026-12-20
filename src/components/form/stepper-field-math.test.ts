import { stepValue } from './stepper-field-math';

describe('stepValue', () => {
  const intOptions = { step: 1, min: 13, max: 100, decimals: 0 };

  it('increments and decrements by step', () => {
    expect(stepValue(20, 1, intOptions)).toBe(21);
    expect(stepValue(20, -1, intOptions)).toBe(19);
  });

  it('clamps to max/min', () => {
    expect(stepValue(100, 1, intOptions)).toBe(100);
    expect(stepValue(13, -1, intOptions)).toBe(13);
  });

  it('starts from defaultStart when current is null', () => {
    expect(stepValue(null, 1, { ...intOptions, defaultStart: 25 })).toBe(26);
    expect(stepValue(null, -1, { ...intOptions, defaultStart: 25 })).toBe(24);
  });

  it('falls back to min when current is null and defaultStart is omitted', () => {
    expect(stepValue(null, 1, intOptions)).toBe(14);
  });

  it('rounds decimals without float drift', () => {
    const options = { step: 0.1, min: 0, max: 10, decimals: 1 };
    expect(stepValue(0.1, 1, options)).toBe(0.2);
    expect(stepValue(0.2, 1, options)).toBe(0.3);
    expect(stepValue(29.9, 1, { step: 1, min: 30, max: 300, decimals: 1 })).toBe(30.9);
  });

  it('clamps a decimal value at the upper bound', () => {
    expect(stepValue(299.5, 1, { step: 1, min: 30, max: 300, decimals: 1 })).toBe(300);
  });

  it('preserves an existing fractional value when stepping by a whole number', () => {
    expect(stepValue(72.5, 1, { step: 1, min: 30, max: 300, decimals: 1 })).toBe(73.5);
  });
});

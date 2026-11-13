import { stepValue } from './step-value';

describe('stepValue', () => {
  it('steps up within range', () => {
    expect(stepValue(1, 0.5, 0.5, 10)).toBe(1.5);
  });

  it('clamps at the lower bound', () => {
    expect(stepValue(0.5, -0.5, 0.5, 10)).toBe(0.5);
  });

  it('clamps at the upper bound', () => {
    expect(stepValue(10, 0.5, 0.5, 10)).toBe(10);
  });

  it('rounds away float drift (0.1 + 0.2 style)', () => {
    expect(stepValue(0.1, 0.2, 0, 10)).toBe(0.3);
  });

  it('clamps to the single point when min === max', () => {
    expect(stepValue(5, 1, 3, 3)).toBe(3);
  });

  it('works as a whole-number stepper (recipe servings, step 1)', () => {
    expect(stepValue(1, 1, 1, 50)).toBe(2);
  });

  it('steps down below zero clamps to min 0', () => {
    expect(stepValue(0, -1, 0, 100)).toBe(0);
  });
});

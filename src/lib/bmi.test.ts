import { calculateBmi, getBmiCategory } from './bmi';

describe('calculateBmi', () => {
  it('computes BMI rounded to 1 decimal place', () => {
    // 70 / (1.8 * 1.8) = 70 / 3.24 = 21.604938... -> 21.6
    expect(calculateBmi(70, 180)).toBe(21.6);
  });

  it('computes BMI for a different height/weight pair', () => {
    // 55 / (1.6 * 1.6) = 55 / 2.56 = 21.484375 -> 21.5
    expect(calculateBmi(55, 160)).toBe(21.5);
  });

  it.each([
    [0, 180],
    [70, 0],
    [-5, 180],
    [70, -180],
  ])('throws for non-positive inputs (%p, %p)', (weightKg, heightCm) => {
    expect(() => calculateBmi(weightKg, heightCm)).toThrow(RangeError);
  });
});

describe('getBmiCategory', () => {
  it.each([
    [18.4, 'underweight'],
    [18.5, 'normal'],
    [24.9, 'normal'],
    [25, 'overweight'],
    [29.9, 'overweight'],
    [30, 'obese'],
    [35, 'obese'],
  ] as const)('classifies %p as %s', (bmi, expected) => {
    expect(getBmiCategory(bmi)).toBe(expected);
  });
});

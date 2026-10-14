export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

export function calculateBmi(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) {
    throw new RangeError('weightKg and heightCm must be positive');
  }
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return Math.round(bmi * 10) / 10;
}

// Boundaries: <18.5 underweight, 18.5-24.9 normal, 25-29.9 overweight, >=30 obese.
export function getBmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) {
    return 'underweight';
  }
  if (bmi < 25) {
    return 'normal';
  }
  if (bmi < 30) {
    return 'overweight';
  }
  return 'obese';
}

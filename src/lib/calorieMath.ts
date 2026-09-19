export type Sex = 'male' | 'female';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export const ACTIVITY_LEVELS: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
];

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const CALORIES_PER_KG = 7700;
const MAX_SAFE_PACE_KG_PER_WEEK = 1;
const SAFETY_FLOOR_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };
const PROTEIN_G_PER_KG_BODYWEIGHT = 1.8;
const FAT_PERCENT_OF_CALORIES = 0.25;

export interface CalorieMathInput {
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  goalWeightKg: number;
  timeframeWeeks: number;
  activityLevel: ActivityLevel;
}

export interface CalorieMathResult {
  bmr: number;
  tdee: number;
  dailyCalorieTarget: number;
  dailyProteinG: number;
  dailyCarbsG: number;
  dailyFatG: number;
  paceKgPerWeek: number;
  warnings: string[];
}

export function calculateBmr({ age, sex, heightCm, weightKg }: Pick<CalorieMathInput, 'age' | 'sex' | 'heightCm' | 'weightKg'>): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  return bmr * ACTIVITY_FACTORS[activityLevel];
}

export function calculateCalorieTargets(input: CalorieMathInput): CalorieMathResult {
  const warnings: string[] = [];

  const bmr = calculateBmr(input);
  const tdee = calculateTdee(bmr, input.activityLevel);

  const deltaKg = input.goalWeightKg - input.weightKg;
  const maxDailyAdjustment = (MAX_SAFE_PACE_KG_PER_WEEK * CALORIES_PER_KG) / 7;
  const requestedDailyAdjustment = (Math.abs(deltaKg) * CALORIES_PER_KG) / (input.timeframeWeeks * 7);

  let dailyAdjustment = requestedDailyAdjustment;
  if (requestedDailyAdjustment > maxDailyAdjustment) {
    dailyAdjustment = maxDailyAdjustment;
    const achievableWeeks = Math.ceil((Math.abs(deltaKg) * CALORIES_PER_KG) / maxDailyAdjustment / 7);
    warnings.push(
      `Обраний термін (${input.timeframeWeeks} тиж.) дає темп більше ${MAX_SAFE_PACE_KG_PER_WEEK} кг/тиждень. ` +
        `Темп обмежено до безпечного рівня — реалістичний термін для цієї цілі: ~${achievableWeeks} тиж.`
    );
  }

  const signedAdjustment = deltaKg < 0 ? -dailyAdjustment : dailyAdjustment;
  let dailyCalorieTarget = Math.round(tdee + signedAdjustment);

  const floor = SAFETY_FLOOR_KCAL[input.sex];
  if (dailyCalorieTarget < floor) {
    warnings.push(
      `Розрахований таргет (${dailyCalorieTarget} ккал) нижчий за безпечний мінімум (${floor} ккал) ` +
        `для вашої статі. Використано мінімально безпечне значення.`
    );
    dailyCalorieTarget = floor;
  }

  const paceKgPerWeek = (Math.abs(tdee - dailyCalorieTarget) * 7) / CALORIES_PER_KG;

  const dailyProteinG = Math.round(input.weightKg * PROTEIN_G_PER_KG_BODYWEIGHT);
  const dailyFatG = Math.round((dailyCalorieTarget * FAT_PERCENT_OF_CALORIES) / 9);
  const remainingCaloriesForCarbs = dailyCalorieTarget - dailyProteinG * 4 - dailyFatG * 9;
  const dailyCarbsG = Math.max(0, Math.round(remainingCaloriesForCarbs / 4));

  if (remainingCaloriesForCarbs < 0) {
    warnings.push(
      'Розрахований таргет замалий для покриття мінімальних потреб у білку й жирі; вуглеводи встановлено на 0. ' +
        'Рекомендуємо переглянути термін або ціль.'
    );
  }

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    dailyCalorieTarget,
    dailyProteinG,
    dailyCarbsG,
    dailyFatG,
    paceKgPerWeek,
    warnings,
  };
}

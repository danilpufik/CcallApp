import type { MealType } from '@/features/food-log/use-today-food-logs';

export const PLAN_SERVINGS_LIMITS = { MIN: 0.5, MAX: 10, STEP: 0.5 } as const;

export function isValidPlanServings(servings: number): boolean {
  if (!Number.isFinite(servings) || servings < PLAN_SERVINGS_LIMITS.MIN || servings > PLAN_SERVINGS_LIMITS.MAX) {
    return false;
  }
  const steps = servings / PLAN_SERVINGS_LIMITS.STEP;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}

export function isValidPlanMealType(value: string): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snack';
}

export function isValidPlanDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year!, month! - 1, day);
  return date.getFullYear() === year && date.getMonth() === month! - 1 && date.getDate() === day;
}

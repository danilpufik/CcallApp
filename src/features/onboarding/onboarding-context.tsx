import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';

import type { ActivityLevel, Sex } from '@/lib/calorieMath';
import type { UnitsPreference } from '@/lib/units';

/** 4 data-collection steps (step-1..step-4) + the post-plan account-linking
 * step (step-5) — shown together as one 5-step `StepProgress` in every
 * onboarding screen's header. */
export const ONBOARDING_TOTAL_STEPS = 5;

export interface OnboardingState {
  age: number | null;
  sex: Sex | null;
  heightCm: number | null;
  weightKg: number | null;
  goalWeightKg: number | null;
  timeframeWeeks: number | null;
  activityLevel: ActivityLevel | null;
  unitsPreference: UnitsPreference;
}

const initialState: OnboardingState = {
  age: null,
  sex: null,
  heightCm: null,
  weightKg: null,
  goalWeightKg: null,
  timeframeWeeks: null,
  activityLevel: null,
  unitsPreference: 'metric',
};

export interface ProfileInsert {
  id: string;
  age: number;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  goal_weight_kg: number;
  timeframe_weeks: number;
  activity_level: ActivityLevel;
  units_preference: UnitsPreference;
  daily_calorie_target: number;
  daily_protein_g: number;
  daily_carbs_g: number;
  daily_fat_g: number;
  // Optional: omitted entirely by onboarding's insert (step-4.tsx), which
  // leaves the column at its DB default (null = auto-calculated goal). Only
  // settings.tsx's water goal field ever sets it explicitly.
  water_goal_ml?: number | null;
  // Optional, same as water_goal_ml above: null/omitted = use the
  // auto-calculated daily_*_g columns (see features/profile/macro-targets.ts).
  protein_target_g?: number | null;
  carbs_target_g?: number | null;
  fat_target_g?: number | null;
}

interface OnboardingContextValue {
  state: OnboardingState;
  updateOnboarding: (partial: Partial<OnboardingState>) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<OnboardingState>(initialState);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      state,
      updateOnboarding: (partial) => setState((prev) => ({ ...prev, ...partial })),
    }),
    [state]
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}

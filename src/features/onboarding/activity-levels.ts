import { ACTIVITY_LEVELS, type ActivityLevel } from '@/lib/calorieMath';

export interface ActivityLevelOption {
  value: ActivityLevel;
  label: string;
  description: string;
}

export const ACTIVITY_LEVEL_OPTIONS: ActivityLevelOption[] = ACTIVITY_LEVELS.map((value) => {
  switch (value) {
    case 'sedentary':
      return {
        value,
        label: 'Сидячий спосіб життя',
        description: 'Мало або без фізичних навантажень, сидяча робота',
      };
    case 'light':
      return {
        value,
        label: 'Легка активність',
        description: '1–3 тренування на тиждень',
      };
    case 'moderate':
      return {
        value,
        label: 'Помірна активність',
        description: '3–5 тренувань на тиждень',
      };
    case 'active':
      return {
        value,
        label: 'Висока активність',
        description: '6–7 тренувань на тиждень',
      };
    case 'very_active':
      return {
        value,
        label: 'Дуже висока активність',
        description: 'Важка фізична робота або 2 тренування на день',
      };
  }
});

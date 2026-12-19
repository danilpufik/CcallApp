import { buildBackup, serializeBackup } from './backup';

const PROFILE_ROW = {
  id: 'user-uuid-123',
  user_id: 'user-uuid-123',
  age: 30,
  sex: 'female',
  height_cm: 165,
  weight_kg: 60,
  goal_weight_kg: 58,
  timeframe_weeks: 12,
  activity_level: 'moderate',
  units_preference: 'metric',
  daily_calorie_target: 1800,
  daily_protein_g: 120,
  daily_carbs_g: 180,
  daily_fat_g: 60,
  water_goal_ml: 2000,
  protein_target_g: null,
  carbs_target_g: null,
  fat_target_g: null,
  created_at: '2026-01-01T00:00:00.000Z',
};

const FOOD_LOG_ROWS = [
  { id: 'log-1', user_id: 'user-uuid-123', date: '2026-03-01', meal_type: 'breakfast', name: 'Oatmeal', calories: 300, protein_g: 10, carbs_g: 50, fat_g: 5, created_at: '2026-03-01T08:00:00.000Z' },
];

describe('buildBackup', () => {
  it('sets the fixed app/schemaVersion fields', () => {
    const backup = buildBackup({ profile: null, datasets: {}, exportedAt: '2026-03-05T00:00:00.000Z', appVersion: '1.0.0' });
    expect(backup.app).toBe('Mera');
    expect(backup.schemaVersion).toBe(1);
    expect(backup.appVersion).toBe('1.0.0');
    expect(backup.exportedAt).toBe('2026-03-05T00:00:00.000Z');
  });

  it('strips user_id from every dataset row', () => {
    const backup = buildBackup({ profile: null, datasets: { foodLogs: FOOD_LOG_ROWS }, exportedAt: 'x', appVersion: '1.0.0' });
    expect(backup.datasets.foodLogs[0]).not.toHaveProperty('user_id');
    expect(backup.datasets.foodLogs[0]).toMatchObject({ id: 'log-1', name: 'Oatmeal', calories: 300 });
  });

  it('strips the profile row id, user_id and created_at', () => {
    const backup = buildBackup({ profile: PROFILE_ROW, datasets: {}, exportedAt: 'x', appVersion: '1.0.0' });
    expect(backup.profile).not.toHaveProperty('id');
    expect(backup.profile).not.toHaveProperty('user_id');
    expect(backup.profile).not.toHaveProperty('created_at');
    expect(backup.profile).toMatchObject({ age: 30, sex: 'female', daily_calorie_target: 1800 });
  });

  it('keeps profile null when there is no profile row yet', () => {
    const backup = buildBackup({ profile: null, datasets: {}, exportedAt: 'x', appVersion: '1.0.0' });
    expect(backup.profile).toBeNull();
  });

  it('never contains an email or token field anywhere in the output', () => {
    const backup = buildBackup({
      profile: PROFILE_ROW,
      datasets: { foodLogs: FOOD_LOG_ROWS },
      exportedAt: 'x',
      appVersion: '1.0.0',
    });
    const serialized = JSON.stringify(backup).toLowerCase();
    expect(serialized).not.toContain('email');
    expect(serialized).not.toContain('token');
    expect(serialized).not.toContain('user-uuid-123');
  });

  it('is deterministic for the same input', () => {
    const input = { profile: PROFILE_ROW, datasets: { foodLogs: FOOD_LOG_ROWS }, exportedAt: 'x', appVersion: '1.0.0' };
    expect(buildBackup(input)).toEqual(buildBackup(input));
  });
});

describe('serializeBackup', () => {
  it('pretty-prints with a 2-space indent', () => {
    const backup = buildBackup({ profile: null, datasets: {}, exportedAt: 'x', appVersion: '1.0.0' });
    const json = serializeBackup(backup);
    expect(json).toContain('\n  "app": "Mera"');
    expect(JSON.parse(json)).toEqual(backup);
  });
});

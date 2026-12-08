-- Manual overrides for the auto-calculated daily_protein_g/carbs_g/fat_g —
-- null means "use the automatic value" (the existing columns already hold
-- it, recalculated whenever the plan is saved in settings.tsx).
alter table public.profiles
  add column protein_target_g numeric(5,1) check (protein_target_g is null or (protein_target_g > 0 and protein_target_g <= 1000)),
  add column carbs_target_g numeric(5,1) check (carbs_target_g is null or (carbs_target_g > 0 and carbs_target_g <= 1000)),
  add column fat_target_g numeric(5,1) check (fat_target_g is null or (fat_target_g > 0 and fat_target_g <= 1000));

-- No RLS change needed: these are new columns on the existing profiles row,
-- already covered by its row-level (not column-level) select/insert/update
-- policies from 20260919120000_create_profiles.sql.

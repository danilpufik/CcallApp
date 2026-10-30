create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  -- Not an enum/CHECK-against-a-fixed-list: the activity catalog
  -- (src/features/workouts/activities.ts) is expected to grow over time
  -- without needing a migration each time.
  activity_key text not null check (char_length(activity_key) between 1 and 40),
  duration_min integer not null check (duration_min between 1 and 1440),
  calories_burned integer not null check (calories_burned between 0 and 10000),
  weight_kg_used numeric(5,1) check (weight_kg_used is null or (weight_kg_used > 0 and weight_kg_used < 700)),
  created_at timestamptz not null default now()
);

create index workout_logs_user_date_idx on public.workout_logs (user_id, date);

alter table public.workout_logs enable row level security;

create policy "Users can view own workout logs"
  on public.workout_logs for select
  using (auth.uid() = user_id);

create policy "Users can insert own workout logs"
  on public.workout_logs for insert
  with check (auth.uid() = user_id);

-- No UPDATE policy, deliberately: a workout entry is add-or-delete only in
-- this version (see task scope) — there is nothing in the app that would
-- ever issue an UPDATE against this table, so no policy is defined for it.
create policy "Users can delete own workout logs"
  on public.workout_logs for delete
  using (auth.uid() = user_id);

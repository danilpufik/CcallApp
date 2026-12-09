create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  waist_cm numeric(4,1) check (waist_cm is null or (waist_cm > 0 and waist_cm < 300)),
  hips_cm numeric(4,1) check (hips_cm is null or (hips_cm > 0 and hips_cm < 300)),
  chest_cm numeric(4,1) check (chest_cm is null or (chest_cm > 0 and chest_cm < 300)),
  created_at timestamptz not null default now(),
  unique (user_id, date),
  check (waist_cm is not null or hips_cm is not null or chest_cm is not null)
);

create index body_measurements_user_date_idx on public.body_measurements (user_id, date);

alter table public.body_measurements enable row level security;

create policy "Users can view own body measurements"
  on public.body_measurements for select
  using (auth.uid() = user_id);

create policy "Users can insert own body measurements"
  on public.body_measurements for insert
  with check (auth.uid() = user_id);

create policy "Users can update own body measurements"
  on public.body_measurements for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own body measurements"
  on public.body_measurements for delete
  using (auth.uid() = user_id);

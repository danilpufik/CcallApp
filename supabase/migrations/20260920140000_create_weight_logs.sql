create table public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  weight_kg numeric(5,1) not null check (weight_kg > 0),
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create index weight_logs_user_date_idx on public.weight_logs (user_id, date);

alter table public.weight_logs enable row level security;

create policy "Users can view own weight logs"
  on public.weight_logs for select
  using (auth.uid() = user_id);

create policy "Users can insert own weight logs"
  on public.weight_logs for insert
  with check (auth.uid() = user_id);

create policy "Users can update own weight logs"
  on public.weight_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

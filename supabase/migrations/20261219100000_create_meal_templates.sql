create table public.meal_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 40),
  created_at timestamptz not null default now()
);

create index meal_templates_user_created_idx on public.meal_templates (user_id, created_at desc);

alter table public.meal_templates enable row level security;

create policy "Users can view own meal templates"
  on public.meal_templates for select
  using (auth.uid() = user_id);

create policy "Users can insert own meal templates"
  on public.meal_templates for insert
  with check (auth.uid() = user_id);

create policy "Users can update own meal templates"
  on public.meal_templates for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own meal templates"
  on public.meal_templates for delete
  using (auth.uid() = user_id);

create table public.saved_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 200),
  brand text null,
  barcode text null,
  calories_per_100g numeric(7,1) not null check (calories_per_100g >= 0 and calories_per_100g <= 2000),
  protein_per_100g numeric(6,1) not null check (protein_per_100g >= 0 and protein_per_100g <= 1000),
  carbs_per_100g numeric(6,1) not null check (carbs_per_100g >= 0 and carbs_per_100g <= 1000),
  fat_per_100g numeric(6,1) not null check (fat_per_100g >= 0 and fat_per_100g <= 1000),
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);

create index saved_foods_user_created_idx on public.saved_foods (user_id, created_at desc);

create unique index saved_foods_user_barcode_idx
  on public.saved_foods (user_id, barcode)
  where barcode is not null;

alter table public.saved_foods enable row level security;

create policy "Users can view own saved foods"
  on public.saved_foods for select
  using (auth.uid() = user_id);

create policy "Users can insert own saved foods"
  on public.saved_foods for insert
  with check (auth.uid() = user_id);

create policy "Users can update own saved foods"
  on public.saved_foods for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own saved foods"
  on public.saved_foods for delete
  using (auth.uid() = user_id);

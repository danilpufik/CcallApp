create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  age int not null check (age > 0 and age < 120),
  sex text not null check (sex in ('male', 'female')),
  height_cm numeric(5,1) not null check (height_cm > 0),
  weight_kg numeric(5,1) not null check (weight_kg > 0),
  goal_weight_kg numeric(5,1) not null check (goal_weight_kg > 0),
  timeframe_weeks int not null check (timeframe_weeks > 0),
  activity_level text not null check (
    activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')
  ),
  units_preference text not null check (units_preference in ('metric', 'imperial')),
  daily_calorie_target int not null check (daily_calorie_target > 0),
  daily_protein_g int not null check (daily_protein_g >= 0),
  daily_carbs_g int not null check (daily_carbs_g >= 0),
  daily_fat_g int not null check (daily_fat_g >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Individuals can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Individuals can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Individuals can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

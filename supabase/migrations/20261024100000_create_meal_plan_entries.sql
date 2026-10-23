create table public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  servings numeric(3,1) not null default 1 check (servings >= 0.5 and servings <= 10),
  created_at timestamptz not null default now()
);

create index meal_plan_entries_user_date_idx on public.meal_plan_entries (user_id, date);

alter table public.meal_plan_entries enable row level security;

create policy "Users can view own meal plan entries"
  on public.meal_plan_entries for select
  using (auth.uid() = user_id);

-- The FK alone does not check that the referenced recipe belongs to the
-- same user (FK checks row existence, not RLS) — without this exists()
-- clause, a user could point a plan entry at someone else's recipe_id.
create policy "Users can insert own meal plan entries"
  on public.meal_plan_entries for insert
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  );

create policy "Users can update own meal plan entries"
  on public.meal_plan_entries for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())
  );

create policy "Users can delete own meal plan entries"
  on public.meal_plan_entries for delete
  using (auth.uid() = user_id);

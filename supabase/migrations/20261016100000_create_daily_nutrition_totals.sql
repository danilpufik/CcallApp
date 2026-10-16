create or replace function public.daily_nutrition_totals(p_from date)
returns table (
  date date,
  calories bigint,
  protein_g bigint,
  carbs_g bigint,
  fat_g bigint,
  entries int
)
language sql
stable
security invoker
as $$
  select
    date,
    sum(calories) as calories,
    sum(protein_g) as protein_g,
    sum(carbs_g) as carbs_g,
    sum(fat_g) as fat_g,
    count(*)::int as entries
  from public.food_logs
  where user_id = auth.uid()
    and date >= p_from
  group by date
  order by date;
$$;

grant execute on function public.daily_nutrition_totals(date) to authenticated;

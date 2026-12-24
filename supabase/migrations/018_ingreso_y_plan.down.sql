-- Vuelve atrás la 018. Se pierden el ingreso aproximado y los planes aceptados; las metas quedan.
alter table public.savings_goals drop constraint if exists savings_goals_plan_entero;
alter table public.savings_goals drop column if exists monthly_amount;
alter table public.savings_goals drop column if exists plan_from;
alter table public.savings_goals drop column if exists due_month;
alter table public.user_settings drop column if exists monthly_income;

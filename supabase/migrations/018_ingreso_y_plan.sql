-- 018: ingreso aproximado y metas con plan.

-- 1) Lo que la persona dice que le entra por mes, más o menos (se pregunta al entrar por primera vez). Vacío: se usa lo que entró otros meses.
alter table public.user_settings add column if not exists monthly_income numeric(14,2) check (monthly_income > 0);

-- 2) El plan que aceptó para una meta (ver shared/metas.ts). Vacío: una meta sin fecha, como hasta ahora.
--    due_month: para qué mes la quiere · plan_from: desde qué mes separa · monthly_amount: cuánto por mes.
alter table public.savings_goals add column if not exists due_month text check (due_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
alter table public.savings_goals add column if not exists plan_from text check (plan_from ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
alter table public.savings_goals add column if not exists monthly_amount numeric(14,2) check (monthly_amount > 0);
alter table public.savings_goals drop constraint if exists savings_goals_plan_entero;
alter table public.savings_goals add constraint savings_goals_plan_entero check (num_nonnulls(due_month, plan_from, monthly_amount) in (0, 3));

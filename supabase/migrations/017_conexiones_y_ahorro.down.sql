-- Vuelve atrás la 017. Antes hay que publicar las funciones gmail y mercadopago anteriores: las nuevas usan estas columnas.
select cron.unschedule('limpiar-conexiones') where exists (select 1 from cron.job where jobname = 'limpiar-conexiones');
delete from public.gmail_link_states;
delete from public.mp_link_states;
alter table public.gmail_link_states drop column if exists pending, drop column if exists pending_at, drop column if exists code_hash;
alter table public.mp_link_states drop column if exists pending, drop column if exists pending_at, drop column if exists code_hash;
drop trigger if exists savings_goals_saved_at on public.savings_goals;
drop function if exists public.touch_goal_saved();
alter table public.savings_goals drop column if exists saved_at;

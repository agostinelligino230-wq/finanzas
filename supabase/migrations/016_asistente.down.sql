-- Vuelve atrás la 016. Se pierden los límites cargados. split_movement queda con la corrección: es la misma función, sin el error.
select cron.unschedule('avisar-asistente') where exists (select 1 from cron.job where jobname = 'avisar-asistente');
drop function if exists public.take_assistant_quota(uuid, date, int, int);
drop table if exists public.assistant_usage;
drop table if exists public.assistant_notices;
drop table if exists public.spending_limits;
alter table public.user_settings drop column if exists assistant_ai;
alter table public.user_settings drop column if exists assistant_alerts;

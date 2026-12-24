-- 017: conexiones más seguras y metas de ahorro que se suman solas.

-- 1) Conectar Gmail o Mercado Pago: el permiso espera acá hasta que lo confirma la misma persona que empezó, con su sesión
--    (ver supabase/functions/_shared/conexion.ts). pending_at: cuándo volvió de Google o Mercado Pago; code_hash: huella del código.
alter table public.gmail_link_states add column if not exists pending jsonb;
alter table public.gmail_link_states add column if not exists pending_at timestamptz;
alter table public.gmail_link_states add column if not exists code_hash text unique;
alter table public.mp_link_states add column if not exists pending jsonb;
alter table public.mp_link_states add column if not exists pending_at timestamptz;
alter table public.mp_link_states add column if not exists code_hash text unique;

-- Lo que nadie confirmó se borra solo: un permiso pendiente no queda guardado.
select cron.unschedule('limpiar-conexiones') where exists (select 1 from cron.job where jobname = 'limpiar-conexiones');
select cron.schedule('limpiar-conexiones', '*/15 * * * *', $$
  delete from public.gmail_link_states where created_at < now() - interval '1 hour' or pending_at < now() - interval '15 minutes';
  delete from public.mp_link_states where created_at < now() - interval '1 hour' or pending_at < now() - interval '15 minutes';
$$);

-- 2) Metas de ahorro: «saved» es lo que la persona escribió y «saved_at» cuándo. Desde ahí, lo que entra en la categoría
--    Ahorro se suma solo (metasConMovimientos en shared/ahorro.ts). Lo que ya estaba cargado cuenta como escrito hoy: no se duplica.
alter table public.savings_goals add column if not exists saved_at timestamptz not null default now();

create or replace function public.touch_goal_saved()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.saved_at := now();
  return new;
end;
$$;
drop trigger if exists savings_goals_saved_at on public.savings_goals;
create trigger savings_goals_saved_at before update of saved on public.savings_goals for each row execute function public.touch_goal_saved();

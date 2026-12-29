-- 022: el repaso del día (para qué fue cada movimiento) y lo que se aprende de esas respuestas.
-- Lo que se separa para ahorrar no necesita nada nuevo: es un movimiento con source = 'reserva' y la cuenta en «account» (ver shared/saldos.ts).

-- 1) Cuándo dijo la persona para qué fue ese movimiento (o que lo dejaba así). Sin fecha: todavía no se le preguntó.
alter table public.movements add column if not exists reviewed_at timestamptz;

-- 2) El aviso de las 22, prendido salvo que lo apague.
alter table public.user_settings add column if not exists daily_review boolean not null default true;

-- 3) Si las dos últimas veces eligió la misma categoría para la misma persona o comercio, el próximo entra directo en esa.
--    Solo lo que llega solo (con external_id) y sin categoría. La clave es la misma que claveDeRepaso en shared/repaso.ts.
create or replace function public.review_key(p_ref text, p_name text, p_description text)
returns text
language sql
immutable
set search_path = public
as $$
  select coalesce(
    nullif(lower(btrim(coalesce(p_ref, p_name, ''))), ''),
    case when lower(btrim(p_description)) !~ '^(transferencia|pago|cobro|compra|movimiento|retiro)( recibida| enviada)?( \(.*\))?$' then lower(btrim(p_description)) end,
    '')
$$;

create or replace function public.apply_learned_category()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_key text := public.review_key(new.counterparty_ref, new.counterparty_name, new.description);
  v_total int;
  v_distinct int;
  v_category text;
begin
  if new.external_id is null or new.external_id ~ '^(fijo|tarjeta):' or new.category not in ('transferencias', 'otro') or new.excluded or new.own_transfer or new.reviewed_at is not null or v_key = '' then
    return new;
  end if;
  select count(*), count(distinct category), min(category) into v_total, v_distinct, v_category
  from (
    select m.category from public.movements m
    where m.user_id = new.user_id and m.movement_type = new.movement_type and m.reviewed_at is not null
      and public.review_key(m.counterparty_ref, m.counterparty_name, m.description) = v_key
    order by m.reviewed_at desc limit 2
  ) ultimas;
  if v_total = 2 and v_distinct = 1 then
    new.category := v_category;
  end if;
  return new;
end;
$$;
revoke all on function public.apply_learned_category() from public, anon, authenticated;
drop trigger if exists learned_category on public.movements;
create trigger learned_category before insert on public.movements for each row execute function public.apply_learned_category();

-- 4) Todos los días a las 22 (hora argentina): la función notificaciones avisa a quien le quedó algo de hoy sin ordenar.
select cron.unschedule('avisar-repaso') where exists (select 1 from cron.job where jobname = 'avisar-repaso');
select cron.schedule(
  'avisar-repaso',
  '0 1 * * *',
  $$ select net.http_post(
       url := 'https://jlsqtygwaertmhurjwbj.supabase.co/functions/v1/notificaciones',
       headers := jsonb_build_object('Content-Type', 'application/json', 'X-Cron-Secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret' limit 1)),
       body := '{"cron": true, "tarea": "repaso"}'::jsonb
     ); $$
);

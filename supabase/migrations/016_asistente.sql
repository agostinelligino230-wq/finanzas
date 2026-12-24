-- 016: asistente. Límites de gasto, permiso para usar IA, avisos al celular y tope de preguntas.
-- Además corrige «Dividir en dos categorías» (punto 5).

-- 1) Límites del mes: uno por categoría y uno general para el día a día (category = 'total').
create table if not exists public.spending_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (char_length(category) between 1 and 60),
  amount numeric(14,2) not null check (amount > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);
alter table public.spending_limits enable row level security;
revoke all on public.spending_limits from anon;
grant select, insert, update, delete on public.spending_limits to authenticated;
drop policy if exists "Own rows" on public.spending_limits;
create policy "Own rows" on public.spending_limits for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 2) Ajustes: la IA arranca apagada (la persona la activa y sabe qué se manda); los avisos, prendidos.
alter table public.user_settings add column if not exists assistant_ai boolean not null default false;
alter table public.user_settings add column if not exists assistant_alerts boolean not null default true;

-- 3) Qué alertas ya se mandaron al celular (para no repetirlas en el mes). Solo lo usa el servidor.
create table if not exists public.assistant_notices (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.assistant_notices enable row level security;
revoke all on public.assistant_notices from anon, authenticated;

-- 4) Cuántas preguntas se hicieron por día (el plan gratis de la IA tiene tope). Solo lo usa el servidor.
create table if not exists public.assistant_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.assistant_usage enable row level security;
revoke all on public.assistant_usage from anon, authenticated;

-- Suma una pregunta si queda lugar en el tope de la persona (por día) y en el de toda la app (por mes).
create or replace function public.take_assistant_quota(p_user uuid, p_day date, p_daily int, p_monthly int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  perform pg_advisory_xact_lock(hashtext('assistant_quota'));
  if (select coalesce(sum(count), 0) from public.assistant_usage where day >= date_trunc('month', p_day)::date) >= p_monthly then
    return false;
  end if;
  insert into public.assistant_usage as u (user_id, day, count) values (p_user, p_day, 1)
  on conflict (user_id, day) do update set count = u.count + 1 where u.count < p_daily
  returning u.count into v_count;
  return v_count is not null;
end;
$$;
revoke all on function public.take_assistant_quota(uuid, date, int, int) from public, anon, authenticated;
grant execute on function public.take_assistant_quota(uuid, date, int, int) to service_role;

-- 5) Dividir un movimiento lo deja confirmado. Antes, «Volver a leer todo Gmail» le devolvía el monto entero del mail
--    y la parte separada quedaba sumada de más.
create or replace function public.split_movement(p_id uuid, p_amount numeric, p_category text)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_row public.movements%rowtype;
  v_new uuid;
begin
  select * into v_row from public.movements where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'No existe el movimiento'; end if;
  if v_row.currency <> 'ARS' then raise exception 'Solo se dividen movimientos en pesos'; end if;
  if p_amount <= 0 or p_amount >= v_row.amount then raise exception 'El monto tiene que ser menor al total'; end if;
  update public.movements set amount = amount - p_amount, confirmed_at = coalesce(confirmed_at, now()) where id = p_id;
  insert into public.movements (user_id, description, amount, category, movement_type, movement_date, paid, currency, source, created_at, trust, confirmed_at, note, lat, lng, accuracy_m, place_name, place_address, located_at, counterparty_name, counterparty_ref)
  values (v_row.user_id, v_row.description, p_amount, p_category, v_row.movement_type, v_row.movement_date, v_row.paid, 'ARS', v_row.source, v_row.created_at, v_row.trust, coalesce(v_row.confirmed_at, now()), v_row.note, v_row.lat, v_row.lng, v_row.accuracy_m, v_row.place_name, v_row.place_address, v_row.located_at, v_row.counterparty_name, v_row.counterparty_ref)
  returning id into v_new;
  return v_new;
end;
$$;
revoke all on function public.split_movement(uuid, numeric, text) from public, anon;
grant execute on function public.split_movement(uuid, numeric, text) to authenticated;

-- 6) Aviso del asistente: todos los días a las 20 de Argentina, como mucho uno por persona.
select cron.unschedule('avisar-asistente') where exists (select 1 from cron.job where jobname = 'avisar-asistente');
select cron.schedule(
  'avisar-asistente',
  '0 23 * * *',
  $$ select net.http_post(
       url := 'https://jlsqtygwaertmhurjwbj.supabase.co/functions/v1/asistente',
       headers := jsonb_build_object('Content-Type', 'application/json', 'X-Cron-Secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret' limit 1)),
       body := '{"cron": true}'::jsonb
     ); $$
);

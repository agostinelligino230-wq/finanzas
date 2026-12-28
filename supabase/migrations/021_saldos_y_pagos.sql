-- 021: que los números den exactos. Un pago suma una sola vez, el saldo de cada cuenta, lo apartado y el sueldo que se pasa de una cuenta a otra.

-- 1) Lo que se sabe de cada movimiento.
--    paid_via: con qué se pagó un fijo, o que la persona dijo que son dos gastos distintos (ver shared/un-pago.ts).
--    own_transfer: pase entre cuentas propias (antes el aviso se descartaba). account: a qué cuenta entró, o de cuál salió lo cargado a mano.
alter table public.movements add column if not exists paid_via text check (length(paid_via) <= 200);
alter table public.movements add column if not exists own_transfer boolean not null default false;
alter table public.movements add column if not exists account text check (length(account) <= 40);

-- 2) La cuenta en la que cobra, si el banco no avisa cuando entra el sueldo: lo que pasa desde ahí a otra cuenta suya es un ingreso.
alter table public.user_settings add column if not exists pay_account text check (length(pay_account) <= 40);

-- 3) El saldo de cada cuenta (ver shared/saldos.ts). balance: lo que dijo la persona, y balance_at: cuándo. De ahí en más se calcula con los movimientos.
--    reserved: cuánto de eso apartó, para que no figure como plata para gastar.
create table if not exists public.account_balances (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider text not null check (length(provider) between 1 and 40),
  currency text not null default 'ARS' check (currency in ('ARS', 'USD')),
  balance numeric(14,2) not null,
  balance_at timestamptz not null default now(),
  reserved numeric(14,2) not null default 0 check (reserved >= 0),
  reserved_at timestamptz,
  primary key (user_id, provider, currency)
);
alter table public.account_balances enable row level security;
drop policy if exists "Own rows" on public.account_balances;
create policy "Own rows" on public.account_balances for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.account_balances from anon;
grant select, insert, update, delete on public.account_balances to authenticated;

-- 4) Poner o corregir un saldo. Van juntos o no va ninguno: el saldo nuevo, de qué cuenta salieron los movimientos que lo explican (p_assign)
--    y lo que quedó sin identificar (p_diff: negativo si falta plata; p_rate: la cotización, si la cuenta es en dólares).
create or replace function public.set_account_balance(p_provider text, p_currency text, p_balance numeric, p_reserved numeric, p_assign uuid[] default '{}', p_diff numeric default 0, p_rate numeric default null)
returns public.account_balances
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_row public.account_balances;
  v_diff numeric := round(coalesce(p_diff, 0), 2);
begin
  if v_user is null then raise exception 'Hay que entrar primero'; end if;
  if p_currency = 'USD' and v_diff <> 0 and coalesce(p_rate, 0) <= 0 then raise exception 'Falta la cotización'; end if;

  insert into public.account_balances as a (user_id, provider, currency, balance, balance_at, reserved, reserved_at)
  values (v_user, p_provider, p_currency, round(p_balance, 2), now(), round(coalesce(p_reserved, 0), 2), case when coalesce(p_reserved, 0) > 0 then now() end)
  on conflict (user_id, provider, currency) do update
  set balance = excluded.balance, balance_at = excluded.balance_at, reserved = excluded.reserved,
      -- La fecha en que se apartó solo cambia si se aparta más: corregir el saldo no la mueve.
      reserved_at = case when excluded.reserved = 0 then null when excluded.reserved > a.reserved then now() else a.reserved_at end
  returning * into v_row;

  update public.movements set account = p_provider
  where user_id = v_user and id = any (coalesce(p_assign, '{}')) and account is null and not own_transfer;

  if v_diff <> 0 then
    insert into public.movements (user_id, description, amount, category, movement_type, movement_date, paid, currency, original_amount, exchange_rate, source, account)
    values (
      v_user, 'Sin identificar', case when p_currency = 'USD' then round(abs(v_diff) * p_rate, 2) else abs(v_diff) end, 'otro',
      case when v_diff < 0 then 'gasto' else 'ingreso' end, (now() at time zone 'America/Argentina/Buenos_Aires')::date, true, p_currency,
      case when p_currency = 'USD' then abs(v_diff) end, case when p_currency = 'USD' then p_rate end, 'ajuste', p_provider
    );
  end if;
  return v_row;
end;
$$;
revoke all on function public.set_account_balance(text, text, numeric, numeric, uuid[], numeric, numeric) from public, anon;
grant execute on function public.set_account_balance(text, text, numeric, numeric, uuid[], numeric, numeric) to authenticated;

-- 5) La puerta de entrada de los movimientos automáticos, igual que en la 015 más: excluded, own_transfer y account.
create or replace function public.ingest_movement(p_user uuid, p_mov jsonb, p_notice jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_channel text := p_notice->>'channel';
  v_key text := p_notice->>'notice_key';
  v_authentic boolean := coalesce((p_notice->>'authentic')::boolean, false);
  v_received timestamptz := coalesce((p_notice->>'received_at')::timestamptz, now());
  v_seen record;
  v_movement uuid;
  v_outcome text;
  v_when timestamptz;
  v_currency text;
  v_amount numeric;
  v_type text;
  v_trust text;
  v_located boolean;
begin
  if v_channel is null or v_key is null then
    raise exception 'Falta el canal o la clave del aviso';
  end if;

  -- Dos avisos de la misma persona no se procesan a la vez (push y mail del mismo movimiento pueden llegar juntos).
  perform pg_advisory_xact_lock(hashtext('ingest:' || p_user::text));

  -- El mismo aviso otra vez (Pub/Sub y la cola del celular reintentan): no se hace nada.
  select movement_id into v_seen from public.incoming_notices where user_id = p_user and channel = v_channel and notice_key = v_key;
  if found then
    return jsonb_build_object('outcome', 'repeated', 'movement_id', v_seen.movement_id);
  end if;

  if p_mov is null or jsonb_typeof(p_mov) = 'null' then
    v_outcome := case when p_notice->>'outcome' in ('discarded', 'unrecognized', 'error') then p_notice->>'outcome' else 'unrecognized' end;
  else
    v_when := coalesce((p_mov->>'datetime')::timestamptz, v_received);
    v_currency := case when p_mov->>'currency' = 'USD' then 'USD' else 'ARS' end;
    v_type := case when p_mov->>'type' = 'ingreso' then 'ingreso' else 'gasto' end;

    -- a) Mismo id externo: el mismo aviso ya se había cargado (por ejemplo, antes de que existiera este registro).
    select id into v_movement from public.movements where user_id = p_user and external_id = p_mov->>'external_id';
    if v_movement is not null then
      v_outcome := 'repeated';
    end if;

    -- b) Mismo número de operación de la misma entidad.
    if v_movement is null and nullif(p_mov->>'op_ref', '') is not null then
      select id into v_movement from public.movements
      where user_id = p_user and source = p_mov->>'source' and op_ref = p_mov->>'op_ref'
      order by created_at limit 1;
      if v_movement is not null then v_outcome := 'merged'; end if;
    end if;

    -- c) Misma entidad, tipo, moneda y monto, a 2 horas o menos, que todavía no tenga un aviso de esta misma vía.
    --    (Dos avisos iguales por la misma vía son dos compras de verdad.)
    if v_movement is null then
      v_amount := case when v_currency = 'USD' then nullif(p_mov->>'original', '')::numeric else (p_mov->>'amount')::numeric end;
      select m.id into v_movement from public.movements m
      where m.user_id = p_user and m.source = p_mov->>'source' and m.movement_type = v_type and m.currency = v_currency
        and (case when v_currency = 'USD' then m.original_amount else m.amount end) = v_amount
        and m.created_at between v_when - interval '2 hours' and v_when + interval '2 hours'
        and not exists (select 1 from public.incoming_notices n where n.movement_id = m.id and n.channel = v_channel)
        and not (v_channel = 'mail' and m.external_id ~ '^(mail|uala|wallbit):')
        and not (v_channel = 'push' and m.external_id like 'push:%')
      order by abs(extract(epoch from (m.created_at - v_when)))
      limit 1;
      if v_movement is not null then v_outcome := 'merged'; end if;
    end if;

    if v_movement is not null then
      -- Un aviso auténtico verifica el movimiento (aunque el primero haya llegado dudoso).
      update public.movements
      set trust = case when v_authentic and trust in ('doubtful', 'legacy') then 'verified' else trust end,
          op_ref = coalesce(op_ref, nullif(p_mov->>'op_ref', '')),
          counterparty_name = coalesce(counterparty_name, nullif(p_mov->>'counterparty_name', '')),
          counterparty_ref = coalesce(counterparty_ref, nullif(p_mov->>'counterparty_ref', ''))
      where id = v_movement;
    else
      v_trust := case when p_mov->>'trust' in ('verified', 'doubtful', 'legacy') then p_mov->>'trust' else 'doubtful' end;
      insert into public.movements (user_id, description, amount, category, movement_type, movement_date, paid, currency, original_amount, exchange_rate, source, external_id, created_at, trust, op_ref, counterparty_name, counterparty_ref, excluded, own_transfer, account)
      values (
        p_user,
        left(coalesce(p_mov->>'description', 'Movimiento'), 120),
        (p_mov->>'amount')::numeric,
        coalesce(p_mov->>'category', 'otro'),
        v_type,
        coalesce((p_mov->>'date')::date, (v_when at time zone 'America/Argentina/Buenos_Aires')::date),
        true,
        v_currency,
        nullif(p_mov->>'original', '')::numeric,
        nullif(p_mov->>'rate', '')::numeric,
        p_mov->>'source',
        p_mov->>'external_id',
        v_when,
        v_trust,
        nullif(p_mov->>'op_ref', ''),
        nullif(p_mov->>'counterparty_name', ''),
        nullif(p_mov->>'counterparty_ref', ''),
        coalesce((p_mov->>'excluded')::boolean, false),
        coalesce((p_mov->>'own_transfer')::boolean, false),
        nullif(p_mov->>'account', '')
      )
      returning id into v_movement;
      v_outcome := 'new';
    end if;

    -- La ubicación del celular se guarda una sola vez y solo si la persona no la apagó en Ajustes.
    v_located := nullif(p_mov->>'lat', '') is not null and nullif(p_mov->>'lng', '') is not null
      and coalesce((select location_enabled from public.user_settings where user_id = p_user), true);
    if v_located then
      update public.movements
      set lat = (p_mov->>'lat')::double precision, lng = (p_mov->>'lng')::double precision,
          accuracy_m = nullif(p_mov->>'accuracy_m', '')::numeric::int, located_at = v_when
      where id = v_movement and lat is null;
    end if;
  end if;

  insert into public.incoming_notices (user_id, channel, provider, notice_key, authentic, auth_detail, title, body, body_expires_at, received_at, outcome, parser, detail, movement_id)
  values (
    p_user, v_channel, p_notice->>'provider', v_key, v_authentic, p_notice->'auth_detail', left(p_notice->>'title', 300),
    case when v_received > now() - interval '30 days' then p_notice->>'body' end,
    case when p_notice->>'body' is not null then v_received + interval '30 days' end,
    v_received, v_outcome, p_notice->>'parser', left(p_notice->>'detail', 200), v_movement
  );

  return jsonb_build_object('outcome', v_outcome, 'movement_id', v_movement);
end;
$$;
revoke all on function public.ingest_movement(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_movement(uuid, jsonb, jsonb) to service_role;

-- 6) Los pases entre cuentas propias que se descartaron: se olvidan esos avisos de mail para que la próxima lectura de Gmail los traiga con las reglas nuevas.
delete from public.incoming_notices where channel = 'mail' and outcome = 'discarded' and detail = 'transferencia a vos mismo' and movement_id is null;

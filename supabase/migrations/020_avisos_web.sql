-- 020: alertas en la versión web (iPhone con la app en la pantalla de inicio, Android y computadora).
-- Cada navegador que las prende guarda su dirección de aviso. Como en la 011, solo se maneja por RPC:
-- así una dirección que pasa a otra cuenta cambia de dueño sin chocar con las reglas de la tabla.

create table if not exists public.web_push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  tested_at timestamptz
);
alter table public.web_push_subscriptions enable row level security;
revoke all on public.web_push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.web_push_subscriptions to service_role;
create index if not exists web_push_subscriptions_user_idx on public.web_push_subscriptions (user_id);

-- La clave con la que el servidor firma los avisos. La crea sola la función avisos-web la primera vez: una única fila.
create table if not exists public.web_push_key (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.web_push_key enable row level security;
revoke all on public.web_push_key from anon, authenticated;
grant select, insert on public.web_push_key to service_role;

-- Prender las alertas en este navegador. El servidor le va a escribir a esa dirección: solo se aceptan
-- las de Apple, Google, Mozilla y Microsoft, para que nadie lo use para llamar a otro lado.
create or replace function public.save_web_push(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión';
  end if;
  if p_endpoint is null or char_length(p_endpoint) > 1000
    or p_endpoint !~ '^https://(([a-z0-9-]+\.)*push\.apple\.com|fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[^[:space:]]+$'
    or coalesce(p_p256dh, '') !~ '^[A-Za-z0-9_-]{87}$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_-]{22}$' then
    raise exception 'Dirección de aviso inválida';
  end if;
  insert into public.web_push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, last_seen_at = now(), tested_at = null;
  -- Hasta 10 navegadores por persona: quedan los que se usaron último.
  delete from public.web_push_subscriptions where endpoint in (
    select endpoint from public.web_push_subscriptions where user_id = auth.uid() order by last_seen_at desc, created_at desc, (endpoint = p_endpoint) desc offset 10
  );
end;
$$;
revoke all on function public.save_web_push(text, text, text) from public, anon;
grant execute on function public.save_web_push(text, text, text) to authenticated;

-- ¿Las alertas de este navegador son de esta cuenta? De paso anota que se sigue usando.
create or replace function public.check_web_push(p_endpoint text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.web_push_subscriptions set last_seen_at = now() where endpoint = p_endpoint and user_id = auth.uid();
  return found;
end;
$$;
revoke all on function public.check_web_push(text) from public, anon;
grant execute on function public.check_web_push(text) to authenticated;

-- Apagar las alertas en este navegador (también al cerrar sesión).
create or replace function public.delete_web_push(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.web_push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;
revoke all on function public.delete_web_push(text) from public, anon;
grant execute on function public.delete_web_push(text) to authenticated;

-- Vuelve atrás la 022. Las categorías que se eligieron quedan; se pierde cuáles ya se habían preguntado.
-- Lo separado para ahorrar queda como gastos de la categoría Ahorro (y lo que se volvió a usar, como ingreso), igual que antes de esta versión.
select cron.unschedule('avisar-repaso') where exists (select 1 from cron.job where jobname = 'avisar-repaso');
drop trigger if exists learned_category on public.movements;
drop function if exists public.apply_learned_category();
drop function if exists public.review_key(text, text, text);
alter table public.user_settings drop column if exists daily_review;
alter table public.movements drop column if exists reviewed_at;

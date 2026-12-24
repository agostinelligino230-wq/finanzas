-- Vuelve atrás la 019. Se pierden el nombre y la foto que cada persona haya puesto.
alter table public.user_settings drop column if exists photo;
alter table public.user_settings drop column if exists display_name;

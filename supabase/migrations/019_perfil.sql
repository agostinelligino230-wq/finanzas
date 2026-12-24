-- 019: nombre y foto de perfil.
-- La foto se achica en el celular (256 × 256) y se guarda acá mismo: la ve solo su dueño, con las reglas de user_settings.
-- Vacías: se usan el nombre y la foto de Google, si entró con Google.
alter table public.user_settings add column if not exists display_name text check (char_length(btrim(display_name)) between 1 and 40);
alter table public.user_settings add column if not exists photo text check (char_length(photo) <= 120000 and photo like 'data:image/jpeg;base64,%');

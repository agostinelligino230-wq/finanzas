-- 023: empezar de cero. Desde qué mes cuentan los números de la persona y con cuánta plata arrancó ese mes (shared/reinicio.ts).
-- start_month: «2027-01». Lo anterior no se borra: se puede mirar, pero no suma ni se compara. null: cuenta todo, como hasta hoy.
-- leftovers: {"2027-01": 150000}, lo que dijo que le había sobrado del mes anterior. Los meses que no están se calculan solos.
-- Lo que tiene ahorrado no va acá: son movimientos de la categoría Ahorro, como los de «Separar» (022).

alter table public.user_settings
  add column if not exists start_month text check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add column if not exists leftovers jsonb not null default '{}'::jsonb check (jsonb_typeof(leftovers) = 'object');

-- Vuelve atrás la 023. Se pierde desde qué mes contaba cada persona: vuelve a contar todo. Los movimientos no se tocan.
alter table public.user_settings
  drop column if exists leftovers,
  drop column if exists start_month;

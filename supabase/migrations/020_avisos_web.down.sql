-- Vuelve atrás la 020. Cada persona tiene que prender de nuevo las alertas si se aplica otra vez.
drop function if exists public.delete_web_push(text);
drop function if exists public.check_web_push(text);
drop function if exists public.save_web_push(text, text, text);
drop table if exists public.web_push_key;
drop table if exists public.web_push_subscriptions;

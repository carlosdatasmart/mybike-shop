-- MyBike – Kontrolle nach tracking.sql (liest nur, ändert nichts)
-- Im SQL Editor des Projekts eaexxoxplucektqwssbp ausführen.
-- Erwartet: vier Mal true.
select
  to_regclass('public.events') is not null                                as tabelle_events,
  to_regprocedure('public.dashboard_kennzahlen(integer)') is not null     as funktion_kennzahlen,
  has_table_privilege('anon', 'public.events', 'INSERT')                  as besucher_darf_einfuegen,
  exists (select 1 from pg_extension where extname = 'pg_cron')          as cron_an;

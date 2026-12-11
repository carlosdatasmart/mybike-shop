-- MyBike – Diagnose: Warum findet die Schnittstelle (Data API) events nicht?
-- Liest nur, ändert nichts. Im SQL Editor des Projekts eaexxoxplucektqwssbp ausführen.
select
  (select string_agg(n.nspname || '.' || c.relname, ', ')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relname in ('events', 'products'))                         as tabellen,
  (select rolconfig::text from pg_roles where rolname = 'authenticator') as schnittstelle_einstellung,
  (select string_agg(evtname, ', ') from pg_event_trigger
    where evtname like 'pgrst%')                                       as neulade_trigger,
  (select string_agg(grantee || ':' || privilege_type, ', ')
     from information_schema.role_table_grants
    where table_schema = 'public' and table_name = 'events')           as rechte_events;

-- =====================================================================
-- MyBike – kontaktanfragen.sql (15.12.2026): Kontaktformular im Chat
-- Grundlage: datenmodell.md, Abschnitt "kontaktanfragen".
--
-- Voraussetzung: schema.sql ist gelaufen (profiles.role, is_admin()).
-- Darf MEHRFACH laufen: vorhandene Anfragen bleiben erhalten.
-- Ausführen im Supabase SQL Editor als postgres (Standard).
--
-- Wer schreibt? NUR die Edge Function "chat" (prüft Name, E-Mail, Anliegen).
-- Wer liest?    NUR der Admin (Dashboard), er darf auch "erledigt" setzen.
-- Datenschutz:  nur nötige Felder, kein Bezug zu Konten,
--               jede Anfrage wird 90 Tage nach dem Eingang gelöscht.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. Voraussetzung prüfen
-- ---------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'Zuerst supabase/schema.sql ausführen (is_admin() fehlt).';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 1. Tabelle (eine Zeile je Anfrage)
-- ---------------------------------------------------------------------
create table if not exists public.kontaktanfragen (
  id               bigint generated always as identity primary key,
  created_at       timestamptz not null default now(),
  conversation_id  uuid,
  name             text not null check (char_length(trim(name)) between 1 and 100),
  email            text not null check (char_length(email) <= 200
                                        and email ~ '^[^@\s<>]+@[^@\s<>]+\.[A-Za-z]{2,}$'),
  anliegen         text not null check (char_length(trim(anliegen)) between 10 and 1000),
  status           text not null default 'neu' check (status in ('neu', 'erledigt')),
  erledigt_at      timestamptz
);

create index if not exists kontaktanfragen_created_at_idx on public.kontaktanfragen (created_at);


-- ---------------------------------------------------------------------
-- 2. Rechte (Schloss 1): ausdrücklich mit grant
--    Website als Besucher (anon): gar nichts.
--    Angemeldete (authenticated): lesen und NUR status/erledigt_at ändern;
--    welche Zeilen: Regeln unten (nur Admin).
--    service_role = die Edge Function auf dem Server: nur einfügen.
-- ---------------------------------------------------------------------
revoke all on public.kontaktanfragen from anon, authenticated, service_role;
grant select on public.kontaktanfragen to authenticated;
grant update (status, erledigt_at) on public.kontaktanfragen to authenticated;
grant insert (conversation_id, name, email, anliegen) on public.kontaktanfragen to service_role;


-- ---------------------------------------------------------------------
-- 3. Zugriffsregeln (Schloss 2): Row Level Security
-- ---------------------------------------------------------------------
alter table public.kontaktanfragen enable row level security;

drop policy if exists "Admin liest Kontaktanfragen" on public.kontaktanfragen;
create policy "Admin liest Kontaktanfragen" on public.kontaktanfragen
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admin markiert Kontaktanfragen" on public.kontaktanfragen;
create policy "Admin markiert Kontaktanfragen" on public.kontaktanfragen
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Keine Regel für insert und delete = über die Website darf das niemand.
-- (service_role umgeht RLS; sie hat aber nur das Einfügen-Recht oben.)


-- ---------------------------------------------------------------------
-- 4. Speicherfrist 90 Tage: jede Nacht um 3:45 Uhr (UTC)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'mybike-kontaktanfragen-90-tage',
      '45 3 * * *',
      $job$delete from public.kontaktanfragen where created_at < now() - interval '90 days'$job$
    );
    raise notice 'Löschauftrag mybike-kontaktanfragen-90-tage ist eingerichtet.';
  else
    raise notice 'pg_cron ist nicht eingeschaltet: Integrations -> Cron aktivieren und diese Datei erneut ausführen.';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 5. Schnittstelle neu laden, damit die neue Tabelle sofort bekannt ist
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- 6. Kontrolle (nur lesen)
-- ---------------------------------------------------------------------
-- Rechte:
--   select grantee, privilege_type, column_name from information_schema.column_privileges
--   where table_name = 'kontaktanfragen' order by grantee, privilege_type;
-- Letzte Anfragen:
--   select id, created_at, name, email, left(anliegen, 60), status from public.kontaktanfragen order by id desc limit 20;
-- Löschauftrag:
--   select jobname, schedule, active from cron.job where jobname like 'mybike-%';

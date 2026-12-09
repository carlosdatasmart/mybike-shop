-- =====================================================================
-- MyBike – tracking.sql (08.12.2026): Statistik-Ereignisse
-- Grundlage: datenmodell.md, Abschnitt "events".
--
-- Voraussetzung: schema.sql ist gelaufen (profiles.role, is_admin()).
-- Vorher in Supabase einschalten: Integrations -> Cron (pg_cron),
-- sonst fehlt nur die automatische Löschung (Hinweis unten).
-- Darf MEHRFACH laufen: vorhandene Daten bleiben erhalten.
-- Ausführen im Supabase SQL Editor als postgres (Standard).
--
-- Datenschutz: keine E-Mail, keine Konto-ID, keine IP-Adresse.
-- Nur eine zufällige Sitzungs-ID (neu nach 30 Minuten ohne Aktivität).
-- Die Website sendet nur nach Einwilligung (js/statistik.js).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. Voraussetzung prüfen: Rolle und Admin-Prüfung aus schema.sql
--    (profiles.role mit 'kunde'/'admin' und public.is_admin())
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'role'
  ) or to_regprocedure('public.is_admin()') is null then
    raise exception 'Zuerst supabase/schema.sql ausführen (profiles.role und is_admin() fehlen).';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 1. Tabelle events (ohne Bezug zu Konten oder Bestellungen)
-- ---------------------------------------------------------------------
create table if not exists public.events (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  event_name   text not null check (event_name in (
                 'page_view', 'view_item', 'add_to_cart',
                 'remove_from_cart', 'begin_checkout', 'purchase')),
  session_id   uuid not null,
  page         text check (page ~ '^#[a-z0-9-]{1,40}$'),
  product_id   text check (product_id ~ '^[a-z0-9-]{1,40}$'),   -- bewusst kein Fremdschlüssel
  quantity     integer check (quantity between 1 and 10),
  value_cents  integer check (value_cents between 0 and 10000000),
  ab_variant   text check (ab_variant ~ '^[a-z0-9_-]{1,20}$')
);

create index if not exists events_created_at_idx on public.events (created_at);


-- ---------------------------------------------------------------------
-- 2. Rechte (Schloss 1): ausdrücklich mit grant
--    Besucher und Angemeldete: NUR einfügen, und nur diese Spalten.
--    id und created_at setzt die Datenbank selbst (kein Zurückdatieren).
--    Kein update, kein delete: über die Website für niemanden.
-- ---------------------------------------------------------------------
revoke all on public.events from anon, authenticated;

grant insert (event_name, session_id, page, product_id, quantity, value_cents, ab_variant)
  on public.events to anon, authenticated;

-- Lesen nur für Angemeldete; welche Zeilen: Regel unten (nur Admin)
grant select on public.events to authenticated;


-- ---------------------------------------------------------------------
-- 3. Zugriffsregeln (Schloss 2): Row Level Security
-- ---------------------------------------------------------------------
alter table public.events enable row level security;

drop policy if exists "Ereignisse einfuegen" on public.events;
create policy "Ereignisse einfuegen" on public.events
  for insert to anon, authenticated
  with check (event_name in (
    'page_view', 'view_item', 'add_to_cart',
    'remove_from_cart', 'begin_checkout', 'purchase'));

drop policy if exists "Admin liest Ereignisse" on public.events;
create policy "Admin liest Ereignisse" on public.events
  for select to authenticated
  using ((select public.is_admin()));

-- Keine Regel für update und delete = niemand darf (RLS sperrt alles,
-- was nicht ausdrücklich erlaubt ist).


-- ---------------------------------------------------------------------
-- 4. Kennzahlen für dashboard.html
--    security invoker: Die Funktion läuft mit den Rechten der Person,
--    die sie aufruft. Für ein normales Konto lässt RLS keine Zeile
--    durch -> überall 0. Nur der Admin sieht echte Zahlen.
-- ---------------------------------------------------------------------
create or replace function public.dashboard_kennzahlen(tage integer default 30)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with e as (
    select * from public.events
    where created_at >= now() - make_interval(days => least(greatest(tage, 1), 30))
  )
  select jsonb_build_object(
    'tage',                     least(greatest(tage, 1), 30),
    'sitzungen',                (select count(distinct session_id) from e),
    'seitenaufrufe',            (select count(*) from e where event_name = 'page_view'),
    'produktaufrufe',           (select count(*) from e where event_name = 'view_item'),
    'sitzungen_mit_warenkorb',  (select count(distinct session_id) from e where event_name = 'add_to_cart'),
    'kassenbesuche',            (select count(*) from e where event_name = 'begin_checkout'),
    'bestellungen',             (select count(*) from e where event_name = 'purchase'),
    'umsatz_cents',             (select coalesce(sum(value_cents), 0) from e where event_name = 'purchase'),
    'top_produkte', (
      select coalesce(jsonb_agg(t order by t.aufrufe desc, t.product_id), '[]'::jsonb)
      from (
        select e.product_id, coalesce(p.name, e.product_id) as name, count(*) as aufrufe
        from e
        left join public.products p on p.id = e.product_id
        where e.event_name = 'view_item' and e.product_id is not null
        group by e.product_id, p.name
        order by aufrufe desc, e.product_id
        limit 5
      ) t
    )
  );
$$;

revoke all on function public.dashboard_kennzahlen(integer) from public, anon;
grant execute on function public.dashboard_kennzahlen(integer) to authenticated;


-- ---------------------------------------------------------------------
-- 5. Speicherfrist 30 Tage: jede Nacht um 3:15 Uhr (UTC) löschen
--    Braucht die Erweiterung pg_cron (Integrations -> Cron).
--    Gleicher Name = vorhandener Auftrag wird ersetzt (darf mehrfach laufen).
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'mybike-events-30-tage',
      '15 3 * * *',
      $job$delete from public.events where created_at < now() - interval '30 days'$job$
    );
    raise notice 'Löschauftrag mybike-events-30-tage ist eingerichtet.';
  else
    raise notice 'pg_cron ist nicht eingeschaltet: Integrations -> Cron aktivieren und diese Datei erneut ausführen.';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 6. Kontrolle (nur lesen)
-- ---------------------------------------------------------------------
-- Löschauftrag vorhanden?
--   select jobname, schedule, command from cron.job where jobname = 'mybike-events-30-tage';
-- Letzte Ereignisse:
--   select created_at, event_name, page, product_id, value_cents from public.events order by id desc limit 20;

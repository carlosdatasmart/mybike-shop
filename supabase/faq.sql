-- =====================================================================
-- MyBike – faq.sql (15.12.2026): Mini-CMS für häufige Fragen (Tag 56)
-- Grundlage: datenmodell.md, Abschnitt "faq", und cms-plan.md.
--
-- Voraussetzung: schema.sql ist gelaufen (profiles.role, is_admin()).
-- Darf MEHRFACH laufen: vorhandene FAQ bleiben erhalten,
-- die Start-FAQ werden nur eingefügt, wenn die Tabelle leer ist.
-- Ausführen im Supabase SQL Editor als postgres (Standard).
--
-- Wer liest?    Alle (auch ohne Login), aber NUR veröffentlichte FAQ.
--               Der Admin liest zusätzlich die Entwürfe.
-- Wer schreibt? NUR der Admin (anlegen, ändern, veröffentlichen, löschen).
-- Datenschutz:  keine Personendaten in dieser Tabelle.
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
-- 1. Tabelle (eine Zeile je Frage)
-- ---------------------------------------------------------------------
create table if not exists public.faq (
  id               bigint generated always as identity primary key,
  frage            text not null check (char_length(trim(frage)) between 5 and 200),
  antwort          text not null check (char_length(trim(antwort)) between 5 and 1000),
  reihenfolge      integer not null default 100 check (reihenfolge between 1 and 999),
  status           text not null default 'entwurf' check (status in ('entwurf', 'veroeffentlicht')),
  aktualisiert_am  timestamptz not null default now()
);

create index if not exists faq_status_reihenfolge_idx on public.faq (status, reihenfolge);

-- Zeitpunkt der letzten Änderung setzt die Datenbank selbst
create or replace function public.faq_zeit_setzen()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.aktualisiert_am := now();
  return new;
end;
$$;

drop trigger if exists faq_zeit on public.faq;
create trigger faq_zeit before insert or update on public.faq
  for each row execute function public.faq_zeit_setzen();


-- ---------------------------------------------------------------------
-- 2. Rechte (Schloss 1): ausdrücklich mit grant
--    Besucher (anon): nur lesen.
--    Angemeldete (authenticated): lesen, anlegen, ändern, löschen –
--    WELCHE Zeilen, entscheiden die Regeln unten (Schreiben nur Admin).
--    id und aktualisiert_am setzt die Datenbank selbst.
-- ---------------------------------------------------------------------
revoke all on public.faq from anon, authenticated;
grant select on public.faq to anon, authenticated;
grant insert (frage, antwort, reihenfolge, status) on public.faq to authenticated;
grant update (frage, antwort, reihenfolge, status) on public.faq to authenticated;
grant delete on public.faq to authenticated;


-- ---------------------------------------------------------------------
-- 3. Zugriffsregeln (Schloss 2): Row Level Security
-- ---------------------------------------------------------------------
alter table public.faq enable row level security;

drop policy if exists "Alle lesen veröffentlichte FAQ" on public.faq;
create policy "Alle lesen veröffentlichte FAQ" on public.faq
  for select to anon, authenticated
  using (status = 'veroeffentlicht');

drop policy if exists "Admin liest alle FAQ" on public.faq;
create policy "Admin liest alle FAQ" on public.faq
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admin legt FAQ an" on public.faq;
create policy "Admin legt FAQ an" on public.faq
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Admin ändert FAQ" on public.faq;
create policy "Admin ändert FAQ" on public.faq
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admin löscht FAQ" on public.faq;
create policy "Admin löscht FAQ" on public.faq
  for delete to authenticated
  using ((select public.is_admin()));


-- ---------------------------------------------------------------------
-- 4. Start-FAQ (nur Fakten, die schon im Shop stehen; nur bei leerer Tabelle)
-- ---------------------------------------------------------------------
insert into public.faq (frage, antwort, reihenfolge, status)
select v.frage, v.antwort, v.reihenfolge, v.status
from (values
  ('Was kostet der Versand?',
   'Der Versand kostet 4,90 €. Ab 50,00 € Warenwert (nach Abzug eines Rabatts) ist er kostenlos.', 10, 'veroeffentlicht'),
  ('Wie schnell wird geliefert?',
   'Ist der Artikel auf Lager, kommt er in 2–4 Werktagen. Du kannst ihn auch in einer Filiale abholen.', 20, 'veroeffentlicht'),
  ('Kann ich einen Artikel zurückgeben?',
   'Ja, du hast 30 Tage Rückgaberecht.', 30, 'veroeffentlicht'),
  ('Wie funktioniert das Glücksrad?',
   'Auf der Startseite kannst du einmal drehen und 10, 20 oder 50 % Rabatt gewinnen. Der Rabatt wird im Warenkorb automatisch abgezogen und gilt für eine Bestellung.', 40, 'veroeffentlicht'),
  ('Was kostet der Workshop „Baue dein eigenes Fahrrad“?',
   'Der Workshop dauert 2 Tage, hat höchstens 8 Teilnehmende und kostet 249 € inklusive Werkzeug und Material. Anmelden kannst du dich auf der Startseite über „Jetzt Platz sichern“.', 50, 'veroeffentlicht'),
  ('Kann ich hier wirklich bestellen?',
   'Nein. MyBike ist ein Demo-Shop aus einem Kursprojekt: Es wird nichts verkauft, bezahlt oder verschickt.', 60, 'veroeffentlicht'),
  ('Gibt es eine Weihnachtsaktion?',
   'Bei Bestellung bis zum 18.12. gibt es eine kostenlose Geschenkverpackung.', 70, 'entwurf')
) as v(frage, antwort, reihenfolge, status)
where not exists (select 1 from public.faq);


-- ---------------------------------------------------------------------
-- 5. Kontrolle: Was steht drin?
-- ---------------------------------------------------------------------
select id, reihenfolge, status, frage from public.faq order by reihenfolge, id;

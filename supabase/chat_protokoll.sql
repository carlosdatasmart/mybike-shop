-- =====================================================================
-- MyBike – chat_protokoll.sql (10.12.2026): Protokoll des Chatbots
-- Grundlage: datenmodell.md, Abschnitt "chat_protokoll".
--
-- Voraussetzung: schema.sql ist gelaufen (profiles.role, is_admin()).
-- Für die 30-Tage-Löschung: Integrations -> Cron (pg_cron) eingeschaltet.
-- Darf MEHRFACH laufen: vorhandene Daten bleiben erhalten.
-- Ausführen im Supabase SQL Editor als postgres (Standard).
--
-- Wer schreibt? NUR die Edge Function "chat" auf dem Server.
-- Die Website kann die Tabelle weder lesen noch beschreiben.
-- Datenschutz: kein Bezug zu Konten; E-Mail, Telefon und IBAN werden
-- maskiert; Frage und Antwort werden nach 30 Tagen geleert.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. Voraussetzung prüfen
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
-- 1. Tabelle chat_protokoll (eine Zeile je Antwort)
-- ---------------------------------------------------------------------
create table if not exists public.chat_protokoll (
  id               bigint generated always as identity primary key,
  created_at       timestamptz not null default now(),
  conversation_id  uuid not null,
  question_no      integer not null check (question_no between 1 and 200),
  question         text check (char_length(question) <= 500),
  answer           text check (char_length(answer) <= 4000),
  input_tokens     integer not null default 0 check (input_tokens >= 0),
  output_tokens    integer not null default 0 check (output_tokens >= 0),
  cost_usd         numeric(10,6) not null default 0 check (cost_usd >= 0),
  status           text not null check (status in ('ok', 'gekuerzt', 'abgelehnt', 'fehler')),
  error_code       text check (error_code ~ '^[a-z0-9_]{1,40}$'),
  response_ms      integer check (response_ms >= 0),
  model            text not null check (char_length(model) between 1 and 60),
  prompt_version   text not null check (char_length(prompt_version) between 1 and 40),
  page             text check (page ~ '^#[a-z0-9-]{1,40}$'),
  device           text check (device in ('mobil', 'desktop'))
);

create index if not exists chat_protokoll_created_at_idx on public.chat_protokoll (created_at);


-- ---------------------------------------------------------------------
-- 2. Zweite Sicherung: maskieren direkt in der Datenbank
--    (die Edge Function maskiert schon vorher; doppelt hält besser)
--    Die Shop-Adresse info@mybike.example bleibt stehen.
-- ---------------------------------------------------------------------
create or replace function public.chat_maskieren(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
           regexp_replace(
             regexp_replace(t,
               '[A-Za-z0-9._%+-]+@(?!mybike\.example)[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[E-Mail]', 'g'),
             '\m[A-Za-z]{2}[0-9]{2}( ?[A-Za-z0-9]{4}){2,7}( ?[A-Za-z0-9]{1,4})?\M', '[IBAN]', 'g'),
           '(\+[0-9]{1,3}|\m0)[0-9 ()/-]{6,}[0-9]', '[Telefon]', 'g');
$$;

create or replace function public.chat_protokoll_maskieren()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.question := public.chat_maskieren(new.question);
  new.answer   := public.chat_maskieren(new.answer);
  return new;
end;
$$;

drop trigger if exists chat_protokoll_maskieren on public.chat_protokoll;
create trigger chat_protokoll_maskieren
  before insert or update of question, answer on public.chat_protokoll
  for each row execute function public.chat_protokoll_maskieren();

revoke all on function public.chat_maskieren(text) from public, anon, authenticated;
revoke all on function public.chat_protokoll_maskieren() from public, anon, authenticated;
-- Die Edge Function schreibt als service_role: Sie muss die Maskierung ausführen dürfen
-- (sonst "42501 permission denied for function chat_maskieren" beim Protokollieren).
grant execute on function public.chat_maskieren(text) to service_role;
grant execute on function public.chat_protokoll_maskieren() to service_role;


-- ---------------------------------------------------------------------
-- 3. Rechte (Schloss 1): ausdrücklich mit grant
--    Website (anon, authenticated): kein Schreiben.
--    Lesen nur für Angemeldete; welche Zeilen: Regel unten (nur Admin).
--    service_role = die Edge Function auf dem Server: nur einfügen.
-- ---------------------------------------------------------------------
revoke all on public.chat_protokoll from anon, authenticated, service_role;
grant select on public.chat_protokoll to authenticated;
grant insert (conversation_id, question_no, question, answer, input_tokens, output_tokens,
              cost_usd, status, error_code, response_ms, model, prompt_version, page, device)
  on public.chat_protokoll to service_role;


-- ---------------------------------------------------------------------
-- 4. Zugriffsregeln (Schloss 2): Row Level Security
-- ---------------------------------------------------------------------
alter table public.chat_protokoll enable row level security;

drop policy if exists "Admin liest Chatprotokoll" on public.chat_protokoll;
create policy "Admin liest Chatprotokoll" on public.chat_protokoll
  for select to authenticated
  using ((select public.is_admin()));

-- Keine Regel für insert, update, delete = über die Website darf niemand.
-- (service_role umgeht RLS; sie hat aber nur das Einfügen-Recht oben.)


-- ---------------------------------------------------------------------
-- 5. Kennzahlen für dashboard.html (security invoker wie bei events)
-- ---------------------------------------------------------------------
create or replace function public.chat_kennzahlen(tage integer default 30)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with c as (
    select * from public.chat_protokoll
    where created_at >= now() - make_interval(days => least(greatest(tage, 1), 30))
  )
  select jsonb_build_object(
    'tage',           least(greatest(tage, 1), 30),
    'gespraeche',     (select count(distinct conversation_id) from c),
    'antworten',      (select count(*) from c),
    'fehler',         (select count(*) from c where status = 'fehler'),
    'abgelehnt',      (select count(*) from c where status = 'abgelehnt'),
    'gekuerzt',       (select count(*) from c where status = 'gekuerzt'),
    'input_tokens',   (select coalesce(sum(input_tokens), 0) from c),
    'output_tokens',  (select coalesce(sum(output_tokens), 0) from c),
    'kosten_usd',     (select coalesce(sum(cost_usd), 0) from c),
    'antwortzeit_ms', (select coalesce(round(avg(response_ms)), 0) from c where status <> 'fehler')
  );
$$;

revoke all on function public.chat_kennzahlen(integer) from public, anon;
grant execute on function public.chat_kennzahlen(integer) to authenticated;


-- ---------------------------------------------------------------------
-- 6. Speicherfrist 30 Tage für die Texte: jede Nacht um 3:30 Uhr (UTC)
--    Frage und Antwort werden geleert, die Zahlen bleiben (Kosten).
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'mybike-chat-texte-30-tage',
      '30 3 * * *',
      $job$update public.chat_protokoll set question = null, answer = null
           where created_at < now() - interval '30 days'
             and (question is not null or answer is not null)$job$
    );
    raise notice 'Löschauftrag mybike-chat-texte-30-tage ist eingerichtet.';
  else
    raise notice 'pg_cron ist nicht eingeschaltet: Integrations -> Cron aktivieren und diese Datei erneut ausführen.';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- 7. Schnittstelle neu laden, damit die neue Tabelle sofort bekannt ist
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- 8. Kontrolle (nur lesen)
-- ---------------------------------------------------------------------
-- Maskieren testen (erfundene Werte):
--   select public.chat_maskieren('Mail mia@example.org, Tel. 0151 2345678, IBAN DE02 1203 0000 0000 2020 51, Shop info@mybike.example');
-- Letzte Antworten:
--   select created_at, question_no, status, input_tokens, output_tokens, cost_usd, response_ms
--   from public.chat_protokoll order by id desc limit 20;

-- =====================================================================
-- MyBike – chat_dashboard.sql (15.12.2026): Chat-Kosten im Dashboard
-- Grundlage: datenmodell.md, Abschnitt 6 ("Chat im Dashboard").
--
-- Voraussetzung: chat_protokoll.sql ist gelaufen (Tabelle chat_protokoll).
-- Darf MEHRFACH laufen. Ändert keine Daten, legt nur eine Lesefunktion an.
--
-- Schutz: security invoker = die Funktion rechnet mit den Rechten der
-- angemeldeten Person. RLS auf chat_protokoll lässt nur den Admin lesen:
-- Ein Kunde bekäme nur Nullen, Besucher (anon) dürfen sie gar nicht aufrufen.
-- Ausgegeben werden nur Zahlen, nie Fragen oder Antworten.
-- Zeitzone für "heute" und "Monat": Europe/Berlin.
-- =====================================================================

create or replace function public.chat_dashboard()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with p as (
    select *, (created_at at time zone 'Europe/Berlin') as lokal
    from public.chat_protokoll
  ),
  jetzt as (
    select (now() at time zone 'Europe/Berlin') as lokal
  ),
  g30 as (                                   -- die letzten 30 Tage
    select * from p where created_at >= now() - interval '30 days'
  ),
  je_gespraech as (
    select conversation_id, sum(cost_usd) as kosten, count(*) as fragen
    from g30 group by conversation_id
  )
  select jsonb_build_object(
    -- Kosten heute und im laufenden Monat (für Hochrechnung und Budget)
    'kosten_heute',    (select coalesce(sum(cost_usd), 0) from p, jetzt
                        where p.lokal::date = jetzt.lokal::date),
    'kosten_monat',    (select coalesce(sum(cost_usd), 0) from p, jetzt
                        where date_trunc('month', p.lokal) = date_trunc('month', jetzt.lokal)),
    'tag_im_monat',    (select extract(day from lokal)::int from jetzt),
    'tage_im_monat',   (select extract(day from date_trunc('month', lokal) + interval '1 month' - interval '1 day')::int from jetzt),

    -- 30 Tage: Nutzung, Kosten je Gespräch, Tokens
    'gespraeche',      (select count(*) from je_gespraech),
    'fragen',          (select count(*) from g30),
    'kosten_30_tage',  (select coalesce(sum(cost_usd), 0) from g30),
    'kosten_je_gespraech_schnitt', (select coalesce(avg(kosten), 0) from je_gespraech),
    'kosten_je_gespraech_max',     (select coalesce(max(kosten), 0) from je_gespraech),
    'fragen_je_gespraech',         (select coalesce(round(avg(fragen), 1), 0) from je_gespraech),
    'input_tokens',    (select coalesce(sum(input_tokens), 0) from g30),
    'output_tokens',   (select coalesce(sum(output_tokens), 0) from g30),
    'antwortzeit_ms',  (select coalesce(round(avg(response_ms)), 0) from g30 where status <> 'fehler'),

    -- Fehler und Ablehnungen
    'status',          (select coalesce(jsonb_object_agg(status, anzahl), '{}'::jsonb)
                        from (select status, count(*) as anzahl from g30 group by status) s),
    'fehlercodes',     (select coalesce(jsonb_agg(jsonb_build_object('code', error_code, 'anzahl', anzahl) order by anzahl desc), '[]'::jsonb)
                        from (select error_code, count(*) as anzahl from g30
                              where error_code is not null group by error_code) f),

    -- Nutzung je Tag (14 Tage), Ansichten, Geräte
    'je_tag',          (select coalesce(jsonb_agg(jsonb_build_object('tag', tag, 'gespraeche', gespraeche,
                                                   'fragen', fragen, 'kosten', kosten) order by tag desc), '[]'::jsonb)
                        from (select lokal::date as tag, count(distinct conversation_id) as gespraeche,
                                     count(*) as fragen, sum(cost_usd) as kosten
                              from p where created_at >= now() - interval '14 days'
                              group by lokal::date) t),
    'seiten',          (select coalesce(jsonb_agg(jsonb_build_object('seite', page, 'fragen', anzahl) order by anzahl desc), '[]'::jsonb)
                        from (select coalesce(page, '–') as page, count(*) as anzahl from g30
                              group by 1 order by 2 desc limit 8) s),
    'geraete',         (select coalesce(jsonb_object_agg(geraet, anzahl), '{}'::jsonb)
                        from (select coalesce(device, 'unbekannt') as geraet, count(*) as anzahl from g30 group by 1) d),

    -- Kosten je Modell und Prompt-Version
    'versionen',       (select coalesce(jsonb_agg(jsonb_build_object('modell', model, 'version', prompt_version,
                                                   'fragen', anzahl, 'kosten', kosten) order by version_erst desc), '[]'::jsonb)
                        from (select model, prompt_version, count(*) as anzahl, sum(cost_usd) as kosten,
                                     min(created_at) as version_erst
                              from g30 group by model, prompt_version) v)
  );
$$;

revoke all on function public.chat_dashboard() from public, anon;
grant execute on function public.chat_dashboard() to authenticated;

notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- Kontrolle (nur lesen) – im SQL Editor (Rolle postgres) sieht man alle Zahlen:
--   select jsonb_pretty(public.chat_dashboard());
-- ---------------------------------------------------------------------

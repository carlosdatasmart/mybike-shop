-- =====================================================================
-- MyBike – seed.sql (Tag 48): die Produkte aus den Produktseiten
-- Erst schema.sql, dann diese Datei. Darf mehrfach laufen:
-- Es werden nur FEHLENDE Produkte angelegt. Was der Admin geändert hat
-- (z. B. Preise), bleibt erhalten ("on conflict do nothing").
-- Preise in Cent. Alle Marken sind erfunden.
-- =====================================================================
insert into public.products
  (id, name, category, short_text, description, price_cents, image_path, image_alt, details, active)
values
  ('schaltwerk', 'Ventaro Trail X12 Schaltwerk', 'Schaltung',
   'Robustes Mountainbike-Schaltwerk für präzise und zuverlässige Gangwechsel im Gelände.',
   'Das Trail X12 Schaltwerk ist ein Klassiker für Mountainbiker, die sich auf jeden Gangwechsel verlassen wollen. Es schaltet knackig und sauber – auch dann, wenn der Trail matschig und ruppig wird.

Ideal als Ersatz für ein verschlissenes Schaltwerk oder als Upgrade für dein Trail- und Tourenbike. In unserem Montagekurs zeigen wir dir, wie du es selbst montierst und einstellst.',
   8990, 'bilder/schaltwerk-trail-x12.webp', 'Ventaro Trail X12 Schaltwerk am Mountainbike',
   '{"Einsatzbereich": "Mountainbike, Trail, Tour", "Material": "Aluminium / Stahl", "Käfiglänge": "lang (für große Kassetten)", "Gewicht": "ca. 260 g", "Farbe": "Silber / Schwarz"}'::jsonb, true),
  ('kurbel', 'Ventaro Strada R50 Kurbelgarnitur', 'Antrieb',
   'Steife 11-fach-Kurbel fürs Rennrad – leicht, langlebig und mit sauberer Kraftübertragung.',
   'Die Strada R50 Kurbel bringt deine Kraft ohne Verluste auf die Kette. Die Kettenblätter 50/34 (Kompakt) sind ideal für sportliche Ausfahrten mit Anstiegen.

Mit 172,5 mm Kurbellänge passt sie zu den meisten Fahrerinnen und Fahrern mittlerer Größe. Unsicher bei der Länge? Wir beraten dich gern im Laden.',
   13900, 'bilder/kurbelgarnitur-strada-r50.webp', 'Ventaro Strada R50 Kurbelgarnitur',
   '{"Einsatzbereich": "Rennrad, Gravel", "Gänge": "11-fach", "Kettenblätter": "50 / 34 Zähne", "Kurbellänge": "172,5 mm", "Material": "Aluminium"}'::jsonb, true),
  ('reifen', 'Asfaltia Veloce 2 Rennradreifen', 'Reifen',
   'Leichter Reifen (ca. 220 g) mit gutem Grip – ideal für Training und lange Ausfahrten.',
   'Der Veloce 2 ist ein leichter Allround-Reifen für das Rennrad. Er rollt leicht, bietet guten Grip in Kurven und eignet sich für Training und lange Touren.

Tipp: Tausche Reifen immer paarweise, damit dein Rad vorne und hinten gleich gut haftet.',
   2995, 'bilder/rennradreifen-veloce-2.webp', 'Asfaltia Veloce 2 Rennradreifen',
   '{"Größe": "700×23C (23-622)", "Gewicht": "ca. 220 g", "Karkasse": "3×60 TPI", "Bauart": "Faltreifen", "Einsatzbereich": "Rennrad, Training"}'::jsonb, true),
  ('sattel', 'Sellwood S17 Ledersattel', 'Sattel',
   'Klassischer Sattel aus echtem Leder, der sich mit der Zeit perfekt an den Fahrer anpasst.',
   'Der S17 ist ein klassischer Ledersattel aus dickem Rindsleder. Das dicke Leder passt sich mit jeder Fahrt besser an deine Sitzknochen an – so wird er mit der Zeit zu deinem ganz persönlichen Sattel.

Perfekt für Pendler, Tourenfahrer und alle, die einen zeitlosen Look lieben. Mit etwas Lederpflege hält er viele Jahre.',
   11900, 'bilder/ledersattel-s17.webp', 'Sellwood Ledersattel an einem Fahrrad',
   '{"Material": "Rindsleder, Stahlgestell", "Breite": "ca. 175 mm", "Länge": "ca. 275 mm", "Gewicht": "ca. 520 g", "Einsatzbereich": "Touren, Alltag, Trekking"}'::jsonb, true),
  ('kassette', 'Kassette & Kette – Verschleiß-Set', 'Antrieb',
   'Verschleißteile-Set für den Antrieb – für ruhigen Lauf und saubere Schaltvorgänge.',
   'Kette und Kassette nutzen sich gemeinsam ab. Wer beides zusammen tauscht, bekommt wieder einen leisen, ruhigen Antrieb und präzise Gangwechsel.

Unser Set enthält eine Kassette und die passende Kette. Sag uns einfach, wie viele Gänge dein Rad hat – wir stellen das richtige Set für dich zusammen.',
   4990, 'bilder/kassette-kette-set.webp', 'Fahrradkassette mit Kette am Hinterrad',
   '{"Inhalt": "1 Kassette, 1 Kette", "Gänge": "9-, 10- oder 11-fach (bitte angeben)", "Kettenverschluss": "Kettenschloss inklusive", "Einsatzbereich": "Trekking, MTB, Rennrad", "Hinweis": "Beispielfoto"}'::jsonb, true)
on conflict (id) do nothing;

-- Kontrolle: erwartet 5 Zeilen
select id, name, price_cents, active from public.products order by id;

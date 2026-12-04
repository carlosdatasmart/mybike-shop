# MyBike – Projektregeln für Claude

MyBike ist ein **erfundener** Fahrradteile-Shop aus dem Kurs KI-Manager (Baustein 3).
Alles ist Beispieldaten: keine echte Firma, keine echten Marken, keine echten Kundendaten.

## Aufbau
- `website/` – die Website für GitHub Pages (eine Datei `index.html`, Ansichten über `#…`)
- `website/bilder/` – fertige Bilder (WebP, höchstens 300 KB, Breite und Höhe im HTML)
- `bilder-original/` – heruntergeladene/erzeugte Originale, **nicht im Repository**
- `bildliste.md` – Herkunft, Lizenz und Alternativtext jedes Bildes
- `datenmodell.md` – Tabellen, ER-Diagramm, Rollen-Matrix
- `supabase/` – `schema.sql`, `seed.sql`, `admin.sql`
- `tools/bilder_vorbereiten.py` – macht aus Originalen fertige Bilder

## Regeln
- **Änderungen am Datenmodell zuerst in `datenmodell.md`**, dann im SQL, dann in der Doku.
- Nur erfundene Marken und Personen (z. B. Mia Beispiel). Keine echten Markennamen.
- Bilder: Alternativtext aus `bildliste.md`, `width`/`height` angeben, unterhalb des ersten
  sichtbaren Bereichs `loading="lazy"`. Jedes neue Bild zuerst in `bildliste.md` eintragen.
- KI-Bilder direkt am Bild als „KI-generiert“ kennzeichnen (`<body data-ki-bilder="an">`)
  und im Bildnachweis mit Anbieter, Tarif und Datum aufführen.
- Supabase: In die Website darf nur die **Project URL** und der **Publishable Key**
  (`sb_publishable_…`). Der **Secret Key** (`sb_secret_…`) und das **Datenbank-Passwort**
  kommen nie in die Website, nie ins Repository, nie in den Browser und nie in den Chat.
- Rollen stehen nur in `profiles.role` und werden nur im SQL Editor vergeben.
- Daten aus der Datenbank nur als Text einsetzen (`textContent`), nie als HTML.
- Vor jedem Push alle Dateien und den Verlauf auf Schlüssel und Passwörter prüfen.
- Commit und Push nur, wenn ich ausdrücklich darum bitte.

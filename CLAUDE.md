# MyBike – Projektregeln für Claude

MyBike ist ein **erfundener** Fahrradteile-Shop aus dem Kurs KI-Manager (Baustein 3).
Alles ist Beispieldaten: keine echte Firma, keine echten Marken, keine echten Kundendaten.

## Aufbau
- `website/` – die Website für GitHub Pages (eine Datei `index.html`, Ansichten über `#…`)
  - `css/shop.css` – Aussehen für alle Seiten; `js/shop.js` – Shop, Warenkorb, Kasse, Ansichten
  - `js/supabase-config.js` – Project URL + Publishable Key (sonst nichts)
  - `js/db-client.js` – Supabase-Client und deutsche Fehlermeldungen
  - `js/datenbank.js` – Produkte aus `products` laden (DB überschreibt HTML, ohne DB: Kaufen gesperrt)
  - `js/konto.js` – Registrieren, Anmelden, Mein Konto (`#anmelden`, `#konto`)
  - `admin.html` + `js/admin.js` – Verwaltung für die Rolle admin (nicht im Menü, noindex)
  - `dashboard.html` + `js/dashboard.js` – Statistik für die Rolle admin (nicht im Menü, noindex, wird nicht gezählt)
  - `js/statistik.js` – Einwilligungsbanner und `messeEreignis()` (vor `shop.js` laden)
  - `js/vendor/supabase.js` – supabase-js 2.119.2 (MIT, Lizenz daneben), kein CDN
- `website/bilder/` – fertige Bilder (WebP, höchstens 300 KB, Breite und Höhe im HTML)
- `bilder-original/` – heruntergeladene/erzeugte Originale, **nicht im Repository**
- `bildliste.md` – Herkunft, Lizenz und Alternativtext jedes Bildes
- `datenmodell.md` – Tabellen, ER-Diagramm, Rollen-Matrix
- `supabase/` – `schema.sql`, `seed.sql`, `admin.sql`, `tracking.sql` (Tabelle `events`, Dashboard, 30-Tage-Löschung)
- `tools/bilder_vorbereiten.py` – macht aus Originalen fertige Bilder

## Regeln
- **Änderungen am Datenmodell zuerst in `datenmodell.md`**, dann im SQL, dann in der Doku.
- Nur erfundene Marken und Personen (z. B. Mia Beispiel). Keine echten Markennamen.
- Bilder: Alternativtext aus `bildliste.md`, `width`/`height` angeben, unterhalb des ersten
  sichtbaren Bereichs `loading="lazy"`. Jedes neue Bild zuerst in `bildliste.md` eintragen.
- KI-Bilder direkt am Bild als „KI-generiert“ kennzeichnen (`<body data-ki-bilder="an">`)
  und im Bildnachweis mit Anbieter, Tarif und Datum aufführen.
- Kein Inline-JavaScript und kein Inline-CSS: Die Content-Security-Policy in `index.html` und
  `admin.html` erlaubt nur eigene Dateien. Neue Supabase-Adresse dort in `connect-src` eintragen.
- Supabase: In die Website darf nur die **Project URL** und der **Publishable Key**
  (`sb_publishable_…`). Der **Secret Key** (`sb_secret_…`) und das **Datenbank-Passwort**
  kommen nie in die Website, nie ins Repository, nie in den Browser und nie in den Chat.
- Rollen stehen nur in `profiles.role` und werden nur im SQL Editor vergeben.
- Daten aus der Datenbank nur als Text einsetzen (`textContent`), nie als HTML.
- Vor jedem Push alle Dateien und den Verlauf auf Schlüssel und Passwörter prüfen.
- Commit und Push nur, wenn ich ausdrücklich darum bitte.

## Statistik (Tracking)
- **Messen nur mit Einwilligung** („Akzeptieren“ im Banner). Ohne Einwilligung wird nichts gesendet.
  „Akzeptieren“ und „Ablehnen“ bleiben gleich groß und gleich auffällig.
- **Keine personenbezogenen Daten** in `events`: keine E-Mail, keine Konto-ID, keine IP, keine Namen oder Adressen.
  Nur die zufällige Sitzungs-ID (neu nach 30 Minuten ohne Aktivität) und ggf. die A/B-Variante.
- **Alle Ereignisse nur über `messeEreignis()`** in `js/statistik.js`. Nirgends sonst direkt in `events` schreiben.
- Nur Ereignisnamen wie Google Analytics: `page_view`, `view_item`, `add_to_cart`, `remove_from_cart`,
  `begin_checkout`, `purchase`. Ein neuer Name zuerst in `datenmodell.md`, dann in `tracking.sql` (check + Regel)
  und in `statistik.js`, dann in der Datenschutzerklärung (`#datenschutz`).
- `dashboard.html` und `admin.html` laden `statistik.js` nicht (werden nicht gezählt).
- **Nie den Secret Key (`sb_secret_…`) in die Website**, auch nicht fürs Dashboard: Geschützt wird über RLS.

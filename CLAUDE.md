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
  - `js/faq.js` – FAQ aus der Tabelle `faq` in die Ansicht `#faq` (nur veröffentlichte, Mini-CMS Tag 56)
  - `admin.html` + `js/admin.js` – Verwaltung für die Rolle admin (nicht im Menü, noindex)
  - `dashboard.html` + `js/dashboard.js` – Statistik für die Rolle admin (nicht im Menü, noindex, wird nicht gezählt)
  - `js/statistik.js` – Einwilligungsbanner und `messeEreignis()` (vor `shop.js` laden)
  - `js/chat-widget.js` – Chat-Assistent „Radl“ (Fenster in `index.html`, Stil in `shop.css`)
  - `js/vendor/supabase.js` – supabase-js 2.119.2 (MIT, Lizenz daneben), kein CDN
  - `produkt-*.html`, `faq.html`, `sitemap.xml`, `robots.txt` – **erzeugt** von `tools/seo_seiten.py` (SEO, Tag 56), nie von Hand ändern
- `website/bilder/` – fertige Bilder (WebP, höchstens 300 KB, Breite und Höhe im HTML)
- `bilder-original/` – heruntergeladene/erzeugte Originale, **nicht im Repository**
- `bildliste.md` – Herkunft, Lizenz und Alternativtext jedes Bildes
- `datenmodell.md` – Tabellen, ER-Diagramm, Rollen-Matrix
- `supabase/` – `schema.sql`, `seed.sql`, `admin.sql`, `tracking.sql` (Tabelle `events`, Dashboard, 30-Tage-Löschung)
  - `chat_protokoll.sql` – Protokoll des Chatbots (RLS, Maskierung, 30-Tage-Löschung der Texte)
  - `faq.sql` – Mini-CMS (Tag 56): Tabelle `faq`, alle lesen Veröffentlichtes, nur Admin schreibt/sieht Entwürfe
  - `kontaktanfragen.sql` – Kontaktformular im Chat (nur die Funktion schreibt, nur Admin liest, 90-Tage-Löschung)
  - `chat_dashboard.sql` – Funktion `chat_dashboard()`: Chat-Kosten, Tokens, Fehler, Versionen fürs Dashboard (security invoker)
  - `functions/chat/index.ts` – Edge Function zwischen Chat-Widget und Claude (Systemanweisung, Kostenbremse, CORS)
- `chatbot-regeln.md` – **Original** der Systemanweisung, zehn Kundenfragen, sechs Testfragen
- `datenfluss-inventur.md` – welche Daten wohin gehen (Grundlage der Datenschutzerklärung, Tag 55)
- `cms-plan.md` – Plan des Mini-CMS (Tag 56): welche Inhalte, wer pflegt, Rechtematrix
- `sprachfunktion-plan.md` + `sprachfunktion.md` – Plan und technische Doku der Spracheingabe im Chat (Tag 57)
- `tools/bilder_vorbereiten.py` – macht aus Originalen fertige Bilder
- `tools/seo_seiten.py` – erzeugt aus `index.html` je Produkt und FAQ eine eigene Seite + Sitemap (SEO)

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

## Rechtstexte (Tag 55)
- **Datenschutzerklärung** = Ansicht `#datenschutz`, **Impressum** = Ansicht `#impressum` in `index.html`.
  Beide im Fuß **jeder** Seite verlinkt (auch `admin.html` und `dashboard.html`).
- **Bei jedem neuen Dienst, jeder neuen Tabelle mit Personendaten, jedem neuen Eintrag im Browser-Speicher und jeder
  geänderten Löschfrist** die Datenschutzerklärung im selben Schritt anpassen: Abschnitt der Verarbeitung (Zweck,
  Rechtsgrundlage, Empfänger, Drittland, Speicherdauer), Tabelle „Speicher in deinem Browser“, Tabelle „Empfänger auf
  einen Blick“, ggf. Widerspruchs-Kasten – und das **Stand-Datum** oben setzen. Danach `datenfluss-inventur.md` nachziehen.
- Nichts hineinschreiben, was der Shop nicht nutzt (keine kopierten Bausteine wie Google Analytics oder Newsletter).
- Impressum nach § 5 DDG: erfundene Musteradresse, sonst Platzhalter in [eckigen Klammern], Demo-Hinweis, **kein OS-Link**.
- Aktuelle Gesetzesnamen: DDG (nicht TMG), TDDDG (nicht TTDSG). Keine Rechtsberatung.
- Commit und Push nur, wenn ich ausdrücklich darum bitte.

## CMS (Tag 56)
- **FAQ werden nur im Admin-Bereich gepflegt** (`admin.html`, Bereich „Inhalte: FAQ“), nicht im Code. Nur die Rolle admin
  schreibt; Besucher, Kunden und der Chatbot sehen **nur `status = veroeffentlicht`** (RLS in `supabase/faq.sql`).
- **Eine Quelle:** Shop-Ansicht `#faq` und Chatbot (`{{FAQ}}` in der Systemanweisung) lesen dieselbe Tabelle.
- Antworten nur als **Klartext**, Anzeige nur mit `textContent` (kein HTML, kein Markdown).
- Die Liste im HTML von `#faq` ist der Stand für Suchmaschinen/KI-Crawler ohne JavaScript; nach größeren
  Änderungen im CMS dort nachziehen. Keine Personendaten in `faq`.
- Neue Inhaltsart fürs CMS: zuerst `cms-plan.md` und `datenmodell.md`, dann SQL, dann Verwaltung und Anzeige.

## SEO (Tag 56, Bonus)
- `#`-Ansichten sind für Google **keine** eigenen Seiten. Darum erzeugt `tools/seo_seiten.py` aus `index.html`
  `produkt-*.html` und `faq.html` (eigener Titel, Beschreibung ≤ 160 Zeichen, canonical, Vorschau, JSON-LD) und `sitemap.xml`.
- **Nach jeder Änderung an `index.html`** (Texte, Preise, FAQ-Liste, Kopf) `python tools/seo_seiten.py` ausführen und die
  erzeugten Dateien mit committen. Den Block zwischen `<!-- SEO-START -->` und `<!-- SEO-ENDE -->` nur in `index.html` ändern.
- JSON-LD (`<script type="application/ld+json">`) ist reine Daten, kein JavaScript; nur Fakten, die auch auf der Seite stehen.
- `robots.txt` liegt unter `/mybike-shop/` und wird von Suchmaschinen **nicht** beachtet (nur im Domain-Hauptordner gültig).
  Schutz von `admin.html`/`dashboard.html` bleibt `noindex` + RLS; die Sitemap in der Google Search Console einreichen.

## Sprachfunktion im Chat (Tag 57)
- Spracheingabe nur über die **Web Speech API des Browsers** (kostenlos, kein Schlüssel). Keine bezahlten Sprachdienste,
  kein Audio an MyBike, Supabase oder Claude. Wo der Browser es anbietet, Erkennung **auf dem Gerät** (`processLocally`).
- Erkannter Text kommt **nur ins Eingabefeld** (`value`); gesendet wird erst mit „Senden“. Höchstens 500 Zeichen.
- Vor dem ersten Einsprechen der Sprach-Hinweis (wohin die Stimme geht, Link Datenschutz). Nichts im Browser speichern.
- Ohne Unterstützung (z. B. Firefox) bleibt 🎤 verborgen. Wechselt der Weg (z. B. eigener Sprachdienst), zuerst
  `sprachfunktion-plan.md`, dann Datenschutzerklärung (Abschnitt 7 + Empfänger-Tabelle) und `sprachfunktion.md`.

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

## Chatbot (Tag 53)
- **Der API-Schlüssel (`ANTHROPIC_API_KEY`) steht nur in Supabase** (Edge Functions → Secrets).
  Nie in eine Datei, nie in die Website, nie ins Repository, nie in den Chat, nie in einen Screenshot.
- Die Systemanweisung wird **zuerst in `chatbot-regeln.md`** geändert, dann wörtlich in
  `supabase/functions/chat/index.ts` (`SYSTEMANWEISUNG`) kopiert, dann `PROMPT_VERSION` in beiden erhöht.
  Nur Fakten aus dem Shop, nichts Erfundenes, **nichts Geheimes** in der Anweisung.
- **Produkte kommen aus der Datenbank** (Tag 54): Die Funktion setzt sie bei jeder Frage an `{{PRODUKTE}}` ein und liest
  dafür nur mit dem Publishable Key (Rolle anon, RLS), nur aktive Produkte und nur nötige Spalten. Keine Preise fest in die Anweisung.
- Modell `claude-haiku-5-5`. Kostenbremse bleibt: höchstens 500 Zeichen je Frage, die letzten 10 Nachrichten,
  höchstens 400 Tokens je Antwort.
- CORS nur für `https://carlosdatasmart.github.io`, `localhost` und `127.0.0.1`.
- `chat_protokoll` schreibt **nur** die Edge Function. Die Website liest und schreibt die Tabelle nie;
  lesen darf nur der Admin (Dashboard). E-Mail, Telefon und IBAN werden maskiert, Texte nach 30 Tagen geleert.
- Der KI-Hinweis („Du chattest mit einer KI“, Antworten können falsch sein, keine persönlichen Daten,
  30 Tage gespeichert, Link zum Datenschutz) erscheint **vor der ersten Frage** und wird nicht entfernt.
- Das Chat-Fenster muss ab 320 px Breite funktionieren und darf das Statistik-Banner nicht verdecken.
- Antworten nur als Text einsetzen (`textContent`). Der Chat sendet keine Statistik-Ereignisse.
- **Kontaktformular** (Tag 54): Claude antwortet im festen Format `{antwort, aktion}`; `aktion` nur aus der Liste
  `keine` / `kontaktformular`. Formulardaten gehen mit `typ: "kontakt"` an die Funktion `chat`, nur sie schreibt in
  `kontaktanfragen`. Lesen und „erledigt“ nur für den Admin (RLS). Anfragen nach 90 Tagen löschen.
- **Dashboard** (Tag 54, Teil C): Chat-Zahlen nur über `chat_dashboard()` (nur Zahlen, nie Fragen/Antworten),
  Kontaktanfragen direkt aus `kontaktanfragen`. Nach jeder Änderung die Gegenprobe: als Kunde und ohne Login keine Zahlen.
- **Antwortvorschlag** (Bonus 2): nur für Admins (die Funktion prüft `is_admin()` mit der Anmeldung des Admins).
  An Claude geht nur das maskierte Anliegen, **nie Name oder E-Mail**. Nichts wird automatisch verschickt.
  Anweisung zuerst in `chatbot-regeln.md` (Block `vorschlag`), dann `VORSCHLAG_ANWEISUNG` + `VORSCHLAG_VERSION` in `index.ts`.
- **E-Mail senden** (Bonus 3): nur der Admin, nur nach Bestätigung, Empfänger nur aus der Datenbank, Versand über Brevo.
  `BREVO_API_KEY` und `BREVO_ABSENDER` stehen **nur** in Supabase (Edge Functions → Secrets), nie in einer Datei,
  nie im Chat, nie in einem Screenshot. Text mit Platzhaltern `[…]` wird nicht gesendet.

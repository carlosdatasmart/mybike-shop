# Datenfluss-Inventur MyBike (Tag 55, Schritt 2)

Stand: 15.12.2026 · Inventur von Claude aus dem Code, **von mir geprüft am: 15.12.2026**
MyBike ist ein erfundener Demo-Shop. Grundlage für die Datenschutzerklärung (`#datenschutz` in `website/index.html`).

Spalte **„In DSE?“** = steht es heute schon in der Datenschutzerklärung? (✅ ja · ⚠️ teilweise · ❌ nein)

---

## 1. Im Browser (localStorage) – keine Cookies

| Schlüssel | Inhalt | Wann weg | Fundstelle | In DSE? |
|---|---|---|---|---|
| `mybike-warenkorb` | Artikel und Mengen | Warenkorb leeren / Bestellung absenden | `js/shop.js:136` | ❌ |
| `mybike-statistik` | nur „ja“ oder „nein“ aus dem Banner | Browserspeicher löschen | `js/statistik.js:12` | ⚠️ |
| `mybike-sitzung` | zufällige Sitzungs-ID + letzte Aktivität, **nur nach „Akzeptieren“** | bei „Ablehnen“; neue ID nach 30 Min. | `js/statistik.js:13` | ✅ |
| `sb-…-auth-token` | Anmeldung (Supabase-Sitzung) | beim Abmelden | `js/db-client.js:23` (Standard von supabase-js) | ❌ |
| `mybike-gluecksrad` | Rabatt aus dem Glücksrad (z. B. 20 %, Code) | nach Einlösen / Browserspeicher löschen | `js/shop.js:252` | ❌ |
| `mybike-kursplaetze` | Demo-Zähler freie Workshop-Plätze | Browserspeicher löschen | `js/shop.js:734` | ❌ |

Gesprächsnummer des Chats (`gespraechId`): nur im offenen Fenster, nicht gespeichert (`js/chat-widget.js:42`).

## 2. In der Datenbank (Supabase, Frankfurt)

| Tabelle | Personendaten | Löschung | Fundstelle | In DSE? |
|---|---|---|---|---|
| `auth.users` (Supabase Auth) | E-Mail, Passwort (verschlüsselt), Anmeldezeiten, IP bei Anmeldung | solange das Konto besteht | `js/konto.js:117` (signUp) | ❌ |
| `profiles` | Vor-/Nachname, Straße, PLZ, Ort, Rolle | mit dem Konto (`on delete cascade`) | `supabase/schema.sql:34` | ❌ |
| `orders`, `order_items` | Bestellungen je Kunde | mit dem Konto | `supabase/schema.sql:46` | ❌ |
| `events` | Ereignis, Seite, Produkt, Betrag, **zufällige Sitzungs-ID** – kein Name/E-Mail/IP | 30 Tage (pg_cron) | `supabase/tracking.sql:35` | ✅ |
| `chat_protokoll` | Frage + Antwort (maskiert), Gesprächs-ID, Seite, Gerät, Tokens, Kosten | Texte nach 30 Tagen geleert | `supabase/chat_protokoll.sql:34` | ✅ |
| `kontaktanfragen` | Name, E-Mail, Anliegen, Gesprächs-ID, Status | 90 Tage nach Eingang | `supabase/kontaktanfragen.sql:30` | ✅ |
| `faq` (Tag 56, CMS) | **keine Personendaten** (Frage, Antwort, Status) | vom Admin gepflegt | `supabase/faq.sql` | nicht nötig |

**Hinweis:** Die Website legt beim Bestellen **keine** Bestellung in `orders` an (nur Ereignis `purchase` mit Einwilligung).
Bestellungen gibt es nur als Beispieldaten aus `seed.sql`. → In der DSE ehrlich so beschreiben.

## 3. Chat und KI

| Was | Wohin | Fundstelle | In DSE? |
|---|---|---|---|
| Frage + letzte 10 Nachrichten + Produktliste aus der DB | Edge Function `chat` → **Anthropic** (Claude) | `supabase/functions/chat/index.ts` | ✅ |
| E-Mail, Telefon, IBAN in der Frage | vor dem Speichern maskiert | `index.ts:161` `maskieren()` | ✅ |
| Antwortvorschlag: nur maskiertes Anliegen, nie Name/E-Mail | Anthropic | `index.ts:361` | ✅ |
| Antwort-E-Mail: Name, E-Mail, Antworttext | **Brevo** | `index.ts` `antwortSenden()` | ✅ |
| Spracheingabe (Tag 57): **Stimme** – nur wenn 🎤 genutzt | **Browser-Hersteller** (Google/Microsoft/Apple) oder auf dem Gerät; MyBike bekommt nur Text | `js/chat-widget.js` (Web Speech API) | ✅ (Abschnitt 7, Tabelle Empfänger) |

## 4. Dienste (Empfänger)

| Dienst | Wofür | Wo | In DSE? |
|---|---|---|---|
| **GitHub Pages** (GitHub, Inc.) | Website ausliefern, **IP-Adresse im Log** | USA | ❌ |
| **Supabase** | Datenbank, Anmeldung, Edge Function, **Protokolle mit IP (1 Tag)** | DB Frankfurt; Support auch außerhalb der EU | ⚠️ (nur Statistik/Chat) |
| **Supabase Auth Mailer** | Bestätigungs-E-Mail bei Registrierung | Supabase | ❌ |
| **Anthropic** | Chat, Antwortvorschlag | USA (Vertrag: Anthropic Ireland) | ⚠️ (Drittland/Absicherung prüfen) |
| **Brevo** | Antwort-E-Mails an Kontaktanfragen | EU | ⚠️ (nur kurzer Satz) |
| **Browser-Hersteller** (Tag 57) | Spracherkennung im Chat – Vertrag zwischen Nutzer und Hersteller, nicht mit MyBike | je nach Browser, oft USA | ✅ |

Keine externen Schriften, kein CDN, keine Karten oder Videos: `supabase.js` ist lokal (`js/vendor/`), externe Adressen im Code
sind nur Supabase und Brevo (geprüft mit Suche nach `https://`).

## 5. Was in der DSE außerdem fehlte (Art. 13 DSGVO)

**Erledigt am 15.12.2026 (Schritt 3):** Alle Punkte unten und alle ❌/⚠️ aus den Tabellen oben stehen jetzt in
`#datenschutz` (Abschnitte 1–12). Die Spalten „In DSE?“ zeigen den Stand **vor** der Überarbeitung.


- ❌ Abschnitt **Hosting** (GitHub Pages)
- ❌ Abschnitt **Konto und Anmeldung** (inkl. Bestätigungs-E-Mail, Anmeldeprotokoll)
- ❌ Abschnitt **Speicher im Browser** (Tabelle oben, § 25 TDDDG)
- ❌ **Empfänger auf einen Blick** mit Drittland und Absicherung
- ❌ **Rechte** (Art. 15–18, 20), **Beschwerde** (Art. 77), **Widerspruch (Art. 21) als eigener Kasten**
- ❌ **Pflichtangaben / keine automatisierte Entscheidung** (Art. 22)
- ❌ **Stand-Datum**
- ⚠️ Verantwortlicher: Platzhalter in eckigen Klammern statt „Musterstraße 1“ (auch im Fuß)

## 6. Meine eigene Liste (Schritt 1) im Vergleich

Diese Punkte hatte ich **nicht** auf meiner Liste: **GitHub Pages speichert beim Aufruf die IP-Adresse (Server in den USA).** Die Inventur hat das gefunden; jetzt steht es in Abschnitt 2 der Datenschutzerklärung.

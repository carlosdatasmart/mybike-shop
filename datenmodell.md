# Datenmodell MyBike (Tag 47)

Stand: 03.12.2026, ergänzt 08.12. (events), 10.12. (chat_protokoll), 15.12.2026 (Chatbot liest products; kontaktanfragen; chat_dashboard; faq für das CMS, Tag 56) · Entwurf von Claude, **von mir geprüft am: 15.12.2026**

MyBike ist ein erfundener Shop. Alle Personen und Marken sind Beispiele.
Änderungen am Datenmodell kommen **zuerst in diese Datei**, dann ins SQL (`supabase/`).

## 1. Überblick

| Tabelle | Inhalt | Quelle im Shop |
|---|---|---|
| `products` | Produkte | Produktkarten und Produktseiten |
| `profiles` | Kundenprofile (Name, Lieferadresse, Rolle) | Registrieren, Mein Konto |
| `orders` | Bestellungen | Kasse |
| `order_items` | Bestellpositionen | Warenkorb beim Bestellen |
| `events` | Statistik-Ereignisse, **ohne Personenbezug**, nur mit Einwilligung | `js/statistik.js` |
| `chat_protokoll` | eine Zeile je Chatbot-Antwort: Kosten, Tokens, Status; Texte maskiert und nach 30 Tagen gelöscht | Edge Function `chat` |
| `kontaktanfragen` | Anfragen aus dem Kontaktformular im Chat (Name, E-Mail, Anliegen); nach 90 Tagen gelöscht | Edge Function `chat` |
| `faq` | häufige Fragen und Antworten (CMS, Tag 56): Entwurf oder veröffentlicht, **ohne Personenbezug** | Ansicht `#faq`, Chatbot, Verwaltung |
| *Login-Dienst* (`auth.users`) | Konten: E-Mail, Passwort **nur als Hashwert** | verwaltet Supabase, nicht unsere Tabelle |

**Nicht in der Datenbank:** Warenkorb (bleibt im Browser bis zur Bestellung), Bilder (Dateien im Projekt,
in der Tabelle nur Pfad und Alternativtext), Passwörter (nur beim Login-Dienst), Zahlungsdaten (im Kurs wird
nicht bezahlt), Workshop-Anmeldungen (siehe offene Fragen).

## 2. Tabellen

### products – Produkte

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | text | **Primärschlüssel**; klein, Ziffern, Bindestriche; = Kennung aus dem HTML (`#produkt-…`) | `schaltwerk` |
| `name` | text | Pflichtfeld, 1–120 Zeichen | Ventaro Trail X12 Schaltwerk |
| `category` | text | Pflichtfeld | Schaltung |
| `short_text` | text | kurzer Text für die Produktkarte | Robustes Mountainbike-Schaltwerk … |
| `description` | text | – | Das Trail X12 Schaltwerk ist ein Klassiker … |
| `price_cents` | integer | Pflichtfeld, mindestens 0 | 8990 |
| `image_path` | text | Pflichtfeld | bilder/schaltwerk-trail-x12.webp |
| `image_alt` | text | Pflichtfeld | Ventaro Trail X12 Schaltwerk am Mountainbike |
| `details` | jsonb | technische Daten; Standard: leer `{}` | {"Gewicht": "ca. 260 g"} |
| `active` | boolean | Standard: wahr; falsch = nicht im Shop | true |
| `created_at` | timestamptz | Standard: jetzt | 2026-12-03 10:00+01 |

### profiles – Kundenprofile

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | uuid | **Primärschlüssel** und **Fremdschlüssel** → `auth.users.id` (1 : 1), wird mit dem Konto gelöscht | 3f2a…-… |
| `first_name` | text | höchstens 100 Zeichen; darf leer sein | Mia |
| `last_name` | text | höchstens 100 Zeichen; darf leer sein | Beispiel |
| `street` | text | höchstens 120 Zeichen | Beispielweg 3 |
| `postal_code` | text | **Text**, 5 Ziffern oder leer | 01067 |
| `city` | text | höchstens 80 Zeichen | Musterstadt |
| `role` | text | `kunde` oder `admin`, Standard `kunde`; ändert nur der Betreiber im SQL Editor | kunde |
| `created_at` | timestamptz | Standard: jetzt | 2026-12-03 10:05+01 |

Kein Passwort, keine E-Mail-Kopie, kein Geburtsdatum, keine Telefonnummer (Datenminimierung, Art. 5 DSGVO).

### orders – Bestellungen

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | bigint | **Primärschlüssel**, fortlaufend ab 1001 = Bestellnummer | 1001 |
| `customer_id` | uuid | **Fremdschlüssel** → `profiles.id`, Pflicht; wird mit dem Kunden gelöscht | 3f2a…-… |
| `status` | text | `eingegangen`, `versendet` oder `storniert`; Standard `eingegangen` | eingegangen |
| `shipping_cents` | integer | Versand **zum Bestellzeitpunkt**, mindestens 0 | 490 |
| `total_cents` | integer | Warenwert plus Versand, mindestens 0 | 3485 |
| `created_at` | timestamptz | Standard: jetzt | 2026-12-03 11:00+01 |

### order_items – Bestellpositionen

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | bigint | **Primärschlüssel**, fortlaufend | 1 |
| `order_id` | bigint | **Fremdschlüssel** → `orders.id`, wird mit der Bestellung gelöscht | 1001 |
| `product_id` | text | **Fremdschlüssel** → `products.id`; Löschen des Produkts wird verhindert | reifen |
| `quantity` | integer | 1 bis 10 | 1 |
| `unit_price_cents` | integer | Preis **zum Kaufzeitpunkt**, mindestens 0 | 2995 |
| *(order_id, product_id)* | – | jedes Produkt nur einmal je Bestellung | – |

### events – Statistik-Ereignisse (Stand 08.12.2026)

Nur nach Einwilligung im Banner. **Kein Bezug zu Konto, Profil oder Bestellung:** keine E-Mail, keine
Konto-ID, keine IP-Adresse. Wird nach **30 Tagen** automatisch gelöscht (pg_cron, täglich).

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | bigint | **Primärschlüssel**, fortlaufend | 1 |
| `created_at` | timestamptz | Standard: jetzt; die Website kann den Wert **nicht** selbst setzen | 2026-12-08 10:00+01 |
| `event_name` | text | Pflicht; nur `page_view`, `view_item`, `add_to_cart`, `remove_from_cart`, `begin_checkout`, `purchase` (Namen wie Google Analytics) | view_item |
| `session_id` | uuid | Pflicht; Zufallswert, neu nach 30 Minuten ohne Aktivität | 9b1e…-… |
| `page` | text | Ansicht der Website (`#…`), höchstens 41 Zeichen | #produkt-reifen |
| `product_id` | text | Artikelkennung wie `products.id`; **bewusst kein Fremdschlüssel** (Statistik bleibt, auch wenn ein Produkt gelöscht wird) | reifen |
| `quantity` | integer | 1 bis 10 oder leer | 1 |
| `value_cents` | integer | Wert in Cent, mindestens 0, oder leer | 2995 |
| `ab_variant` | text | Variante eines A/B-Tests, sonst leer (zurzeit kein Test) | – |

### chat_protokoll – Chatbot-Protokoll (Stand 10.12.2026)

Eine Zeile **je Antwort** des Chatbots. Geschrieben wird **nur** von der Edge Function `chat` auf dem
Server (nicht von der Website). **Kein Bezug zu Konto oder Profil.** E-Mail-Adressen, Telefonnummern
und IBAN werden vor dem Speichern durch `[E-Mail]`, `[Telefon]`, `[IBAN]` ersetzt. Frage und Antwort
werden nach **30 Tagen** geleert (pg_cron); die Zahlen (Tokens, Kosten) bleiben für die Kostenübersicht.

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | bigint | **Primärschlüssel**, fortlaufend | 1 |
| `created_at` | timestamptz | Standard: jetzt | 2026-12-10 14:00+01 |
| `conversation_id` | uuid | Pflicht; Zufallswert je geöffnetem Chat, nicht mit einem Konto verknüpft | 5c0d…-… |
| `question_no` | integer | Pflicht; 1, 2, 3 … innerhalb des Gesprächs, 1 bis 200 | 2 |
| `question` | text | Frage, **maskiert**, höchstens 500 Zeichen; nach 30 Tagen leer | Was kostet der Versand? |
| `answer` | text | Antwort, **maskiert**, höchstens 4000 Zeichen; nach 30 Tagen leer | Der Versand kostet 4,90 € … |
| `input_tokens` | integer | mindestens 0 | 1450 |
| `output_tokens` | integer | mindestens 0 | 62 |
| `cost_usd` | numeric(10,6) | berechnete Kosten in US-Dollar, mindestens 0 | 0.000176 |
| `status` | text | `ok`, `gekuerzt` (Antwort an der Grenze abgeschnitten), `abgelehnt` (Sicherheitsfilter) oder `fehler` | ok |
| `error_code` | text | kurzer Fehlercode oder leer, höchstens 40 Zeichen | rate_limit |
| `response_ms` | integer | Antwortzeit in Millisekunden, mindestens 0 | 1830 |
| `model` | text | Pflicht; KI-Modell | claude-haiku-5-5 |
| `prompt_version` | text | Pflicht; Version der Systemanweisung (`chatbot-regeln.md`) | v1-2026-12-10 |
| `page` | text | Ansicht der Website (`#…`), höchstens 41 Zeichen | #produkt-sattel |
| `device` | text | `mobil` oder `desktop` | mobil |

### kontaktanfragen – Kontaktformular im Chat (Stand 15.12.2026)

Wenn jemand im Chat einen Menschen sprechen will, unzufrieden ist, etwas reklamiert oder Radl nicht weiterweiß,
zeigt das Chatfenster ein Formular. **Geschrieben wird nur von der Edge Function `chat`** (sie prüft die Felder),
nie direkt von der Website. **Lesen und als erledigt markieren darf nur der Admin.** Es sind **personenbezogene
Daten** (Name, E-Mail): nur die nötigen Felder, Zweck und Datenschutz-Link stehen am Formular, jede Zeile wird
**90 Tage** nach dem Eingang automatisch gelöscht (pg_cron). Kein Bezug zu Konto oder Profil.

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | bigint | **Primärschlüssel**, fortlaufend | 1 |
| `created_at` | timestamptz | Standard: jetzt | 2026-12-15 14:00+01 |
| `conversation_id` | uuid | Gesprächs-ID aus dem Chat (Zufallswert), damit der Admin das Gespräch im Protokoll findet; darf leer sein | 5c0d…-… |
| `name` | text | Pflicht, 1 bis 100 Zeichen | Mia Beispiel |
| `email` | text | Pflicht, Form einer E-Mail-Adresse, höchstens 200 Zeichen | mia@example.org |
| `anliegen` | text | Pflicht, 10 bis 1000 Zeichen | Mein Sattel knarzt … |
| `status` | text | `neu` oder `erledigt`, Standard `neu` | neu |
| `erledigt_at` | timestamptz | Zeitpunkt „erledigt“, sonst leer | – |

### faq – häufige Fragen (CMS, Stand 15.12.2026)

Inhalt für das Mini-CMS (Plan: `cms-plan.md`). **Gepflegt nur vom Admin** in `admin.html`, ohne Code.
**Website und Chatbot lesen dieselbe Tabelle**, aber nur Zeilen mit `status = veroeffentlicht`.
Antworten sind **reiner Text** (kein HTML, kein Markdown) und werden nur mit `textContent` angezeigt.
Keine Personendaten, auch kein „geändert von“. Steht für sich, keine Beziehung zu anderen Tabellen.

| Spalte | Datentyp | Regel | Beispiel |
|---|---|---|---|
| `id` | bigint | **Primärschlüssel**, fortlaufend | 1 |
| `frage` | text | Pflicht, 5 bis 200 Zeichen | Was kostet der Versand? |
| `antwort` | text | Pflicht, 5 bis 1000 Zeichen, nur Text | 4,90 €, ab 50 € Warenwert kostenlos. |
| `reihenfolge` | integer | 1 bis 999, kleine Zahl steht oben, Standard 100 | 10 |
| `status` | text | `entwurf` oder `veroeffentlicht`, Standard `entwurf` | veroeffentlicht |
| `aktualisiert_am` | timestamptz | setzt die Datenbank bei jedem Speichern (Trigger) | 2026-12-15 16:00+01 |

## 3. Schlüssel und Beziehungen

| Beziehung | Art | Lesen in beide Richtungen |
|---|---|---|
| Konto – Profil | 1 : 1 | Jedes Konto hat genau ein Profil. Jedes Profil gehört zu genau einem Konto. |
| Profil – Bestellung | 1 : n | Ein Profil hat keine, eine oder viele Bestellungen. Jede Bestellung gehört zu genau einem Profil. |
| Bestellung – Position | 1 : n | Eine Bestellung hat mindestens eine Position. Jede Position gehört zu genau einer Bestellung. |
| Produkt – Position | 1 : n | Ein Produkt steht in keiner, einer oder vielen Positionen. Jede Position nennt genau ein Produkt. |
| Bestellung – Produkt | **n : m** | aufgelöst über die Zwischentabelle `order_items` |

`events`, `chat_protokoll` und `kontaktanfragen` haben **keine Beziehung** zu anderen Tabellen (gewollt: kein Bezug zu Konten).

**Löschregeln:** Konto gelöscht → Profil gelöscht → seine Bestellungen → deren Positionen (Kaskade nur in diese
Richtung). Ein Produkt, das in einer Bestellung steht, lässt sich nicht löschen: Es wird stattdessen auf
`active = false` gesetzt.

## 4. ER-Diagramm (Krähenfuß-Notation)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "hat genau ein"
    PROFILES ||--o{ ORDERS : "gibt auf"
    ORDERS ||--|{ ORDER_ITEMS : "besteht aus"
    PRODUCTS ||--o{ ORDER_ITEMS : "steht in"

    AUTH_USERS {
        uuid id PK
        text email
        text encrypted_password "nur Hashwert"
    }
    PROFILES {
        uuid id PK, FK "= auth.users.id"
        text first_name
        text last_name
        text street
        text postal_code "Text, 5 Ziffern"
        text city
        text role "kunde oder admin"
        timestamptz created_at
    }
    ORDERS {
        bigint id PK "ab 1001"
        uuid customer_id FK
        text status
        integer shipping_cents
        integer total_cents
        timestamptz created_at
    }
    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        text product_id FK
        integer quantity "1 bis 10"
        integer unit_price_cents
    }
    EVENTS {
        bigint id PK
        timestamptz created_at
        text event_name "6 erlaubte Namen"
        uuid session_id "Zufall, 30 Min."
        text page
        text product_id "kein FK"
        integer quantity
        integer value_cents
        text ab_variant
    }
    CHAT_PROTOKOLL {
        bigint id PK
        timestamptz created_at
        uuid conversation_id "Zufall je Chat"
        integer question_no
        text question "maskiert, 30 Tage"
        text answer "maskiert, 30 Tage"
        integer input_tokens
        integer output_tokens
        numeric cost_usd
        text status
        text error_code
        integer response_ms
        text model
        text prompt_version
        text page
        text device
    }
    FAQ {
        bigint id PK
        text frage
        text antwort
        integer reihenfolge
        text status "entwurf oder veroeffentlicht"
        timestamptz aktualisiert_am
    }
    PRODUCTS {
        text id PK "Artikelkennung"
        text name
        text category
        text short_text
        text description
        integer price_cents
        text image_path
        text image_alt
        jsonb details
        boolean active
        timestamptz created_at
    }
```

**So liest du die Linienenden:** `||` genau eins · `o{` keins, eins oder viele · `|{` eins oder viele.
Am Kasten steht das Höchstens, davor das Mindestens.

## 5. Normalisierung – die vier Prüffragen

| Prüffrage | Antwort |
|---|---|
| Steht in einer Zelle mehr als ein Wert (Liste)? | Nein. Adresse ist in Straße, PLZ und Ort geteilt. Ausnahme bewusst: `details` (technische Daten, nur zur Anzeige, nie gefiltert). |
| Hängt eine Spalte nur von einem Teil des Schlüssels ab? | Nein. Alle Tabellen haben einen einfachen Schlüssel. |
| Hängt eine Spalte über eine andere Spalte vom Schlüssel ab? | Nein. Produktname und Preis stehen nur in `products`; die Bestellung kennt nur `product_id`. |
| Steht eine Information an zwei Stellen? | Nur gewollt: `unit_price_cents` hält den Preis **beim Kauf** fest, damit spätere Preisänderungen alte Bestellungen nicht verändern. |

## 6. Rollen-Matrix: Wer darf was?

| Tabelle | Besucher (`anon`) | Kunde (`authenticated`) | Admin (`role = admin`) |
|---|---|---|---|
| products | aktive lesen | aktive lesen | alle lesen, anlegen, ändern, löschen |
| profiles | nichts | eigenes lesen; Name und Adresse ändern (nicht die Rolle) | alle lesen |
| orders | nichts | eigene lesen | alle lesen |
| order_items | nichts | eigene lesen | alle lesen |
| events | nur einfügen (erlaubte Namen) | nur einfügen (erlaubte Namen) | alle lesen; Dashboard-Kennzahlen |
| chat_protokoll | nichts | nichts | alle lesen; Chat-Kosten und -Kennzahlen im Dashboard (`chat_dashboard`) |
| kontaktanfragen | nichts | nichts | alle lesen; `status` auf erledigt setzen |
| faq | veröffentlichte lesen | veröffentlichte lesen | alle lesen (auch Entwürfe), anlegen, ändern, veröffentlichen, löschen |

Ändern oder Löschen von `events` ist über die Website **für niemanden** möglich, auch nicht für den Admin.
Gelöscht wird nur automatisch nach 30 Tagen in der Datenbank.

`chat_protokoll` schreibt **nur** die Edge Function `chat` auf dem Server (mit dem dort hinterlegten
Service-Schlüssel, der nie in die Website kommt). Die Website selbst kann die Tabelle weder lesen noch beschreiben.

`kontaktanfragen` schreibt ebenfalls **nur** die Edge Function `chat` (nach Prüfung von Name, E-Mail und Anliegen).
Besucher und Kunden können Anfragen weder lesen noch ändern, auch nicht ihre eigene.

Die Edge Function `chat` **liest** `products` seit 15.12.2026 mit dem **Publishable Key**, also mit den Rechten
eines Besuchers (`anon`): nur aktive Produkte, nur die Spalten name, category, short_text, price_cents, details.
Kunden, Bestellungen und Protokolle kann sie damit nicht lesen. Den Service-Schlüssel nutzt sie **nur** zum
Schreiben ins `chat_protokoll` und in `kontaktanfragen`. Claude selbst hat keinen Zugang zur Datenbank.

**Chat im Dashboard (Tag 54, Teil C):** Die Funktion `chat_dashboard()` (`supabase/chat_dashboard.sql`) rechnet aus
`chat_protokoll` Kosten heute und im Monat (mit Hochrechnung), Kosten je Gespräch (Durchschnitt, teuerstes), Tokens,
Gespräche und Fragen je Tag, Ansichten, Geräte, Fehler und Ablehnungen sowie Kosten je Modell und Prompt-Version.
Sie läuft mit den Rechten der angemeldeten Person (`security invoker`): Wegen RLS bekommt nur der Admin echte Zahlen,
ein Kunde nur Nullen, Besucher dürfen sie gar nicht aufrufen. Texte (Fragen, Antworten) gibt sie nicht aus.
Die Kontaktanfragen liest das Dashboard direkt aus `kontaktanfragen` (RLS: nur Admin) und setzt dort `status`.

**Antwortvorschlag (Bonus 2):** Die Funktion `chat` (`typ: "vorschlag"`) liest eine Anfrage **mit der Anmeldung des
Admins** (Publishable Key + sein Token): `is_admin()` und RLS entscheiden, nicht die Funktion. Sie liest nur `anliegen`
und `conversation_id` (nie Name und E-Mail), schickt das maskierte Anliegen an Claude und schreibt die Kosten ins
`chat_protokoll` (Ansicht `#dashboard`). Keine neue Tabelle, keine neuen Rechte; gespeichert wird der Entwurf nicht.

**Antwort senden (Bonus 3):** `typ: "senden"` prüft ebenso `is_admin()` mit der Anmeldung des Admins, liest Name und
E-Mail **aus `kontaktanfragen`** (nie aus dem Browser) und verschickt den vom Admin geprüften Text über **Brevo**.
Schlüssel und Absender stehen nur als Secrets in Supabase (`BREVO_API_KEY`, `BREVO_ABSENDER`). Danach setzt sie
`status = erledigt` (Recht des Admins). Der Text der E-Mail wird nicht gespeichert. Keine neue Tabelle, keine neuen Rechte.

**FAQ (CMS, Tag 56):** Die Funktion `chat` liest bei jeder Frage die **veröffentlichten** FAQ mit dem Publishable Key
(Rolle `anon`, RLS), nur `frage` und `antwort`, und setzt sie an `{{FAQ}}` in die Systemanweisung. Entwürfe sieht sie nie.

Geschützt wird **in der Datenbank** (Rechte mit `grant` + Zugriffsregeln mit RLS), nicht auf der Website.

## 7. Beispieldaten (erfunden, Summen geprüft)

**Versandregel (wie im Shop):** 4,90 € (490 Cent); ab 50,00 € Warenwert versandkostenfrei.

### Produkte (aus den Produktseiten)

| id | name | category | price_cents |
|---|---|---|---|
| schaltwerk | Ventaro Trail X12 Schaltwerk | Schaltung | 8990 |
| kurbel | Ventaro Strada R50 Kurbelgarnitur | Antrieb | 13900 |
| reifen | Asfaltia Veloce 2 Rennradreifen | Reifen | 2995 |
| sattel | Sellwood S17 Ledersattel | Sattel | 11900 |
| kassette | Kassette & Kette – Verschleiß-Set | Antrieb | 4990 |

### Personen (nur als Beispiel, nicht im SQL – Konten entstehen beim Registrieren)

| Person | E-Mail | Rolle |
|---|---|---|
| Mia Beispiel | mia@example.org | kunde |
| Jonas Muster | jonas@example.org | kunde |
| Alex Admin | admin@example.org | admin |

### Bestellungen

| Bestellung | Kunde | Positionen | Warenwert | Versand | Summe |
|---|---|---|---|---|---|
| 1001 | Mia Beispiel | 1 × reifen à 2995 | 2995 | 490 | **3485** |
| 1002 | Mia Beispiel | 1 × schaltwerk à 8990 + 2 × reifen à 2995 | 14980 | 0 (ab 5000) | **14980** |
| 1003 | Jonas Muster | 1 × kassette à 4990 | 4990 | 490 (unter 5000) | **5480** |

Geprüft: 2995 + 490 = 3485 · 8990 + 5990 = 14980 ≥ 5000 → kein Versand · 4990 < 5000 → 4990 + 490 = 5480.

## 8. Offene Fragen

1. **Workshop „Baue dein eigenes Fahrrad“:** Sollen Anmeldungen in die Datenbank (eigene Tabelle)? Bisher nein.
2. **Bestellen als Gast (Bonus Tag 48):** Dann braucht `orders` Platz für Name und Adresse ohne Konto,
   und `customer_id` wäre nicht mehr Pflicht. Erst hier planen, dann SQL.
3. **Kassette & Kette:** Die Gangzahl (9-, 10- oder 11-fach) ist heute ein Hinweis. Später eigene Varianten?
4. ~~Ereignisse/Statistik~~ – erledigt am 08.12.2026: Tabelle `events` (siehe oben), SQL in `supabase/tracking.sql`.

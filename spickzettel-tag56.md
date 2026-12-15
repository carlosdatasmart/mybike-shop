# Spickzettel Tag 56 – CMS, SEO und PageSpeed für meinen Shop

MyBike ist ein erfundener Demo-Shop. Alle Inhalte sind Beispieldaten.

---

## 1. Worum ging es? (1 Satz)

> „Ich ändere Inhalte meines Shops **ohne Code** im Admin-Bereich – und sie erscheinen sofort im Shop **und** im Chat.“

| Begriff | Einfach erklärt |
|---|---|
| **CMS** (Content-Management-System) | Inhalte liegen in der Datenbank, nicht im Code. Pflegen über ein Formular. |
| **Entwurf / veröffentlicht** | Ein Entwurf sieht nur der Admin. Erst „veröffentlicht“ sehen Besucher und Chatbot. |
| **Eine Quelle** | Shop-Seite `#faq` und Chatbot „Radl“ lesen dieselbe Tabelle `faq`. Nie zwei Stände. |
| **SEO** | Suchmaschinen sollen jede Seite finden und verstehen (Titel, Beschreibung, Daten). |
| **GEO** | Dasselbe für KI-Suchen: Inhalte stehen im HTML, weil KI-Crawler kein JavaScript ausführen. |

---

## 2. Schritt 1 – Planen (`cms-plan.md`)

**Meine Entscheidung:** **FAQ** ins CMS, gepflegt **nur vom Admin**.

| Inhalt | Ins CMS? | Warum |
|---|---|---|
| FAQ | ✅ | ändert sich oft, reiner Text, keine Personendaten, Shop + Chat nutzen sie |
| Produkte | schon da | seit Tag 50 in `products` |
| Rechtstexte, Layout | ❌ | brauchen Prüfung bzw. sind Code |

---

## 3. Schritt 2 – Einbauen

| Teil | Datei | Was |
|---|---|---|
| Datenmodell | `datenmodell.md` | zuerst beschrieben (Projektregel!) |
| Tabelle + Rechte | `supabase/faq.sql` | Spalten mit Prüfungen, **RLS** |
| Verwaltung | `admin.html`, `js/admin.js` | anlegen, ändern, Status, löschen (mit Rückfrage) |
| Shop | `index.html`, `js/faq.js` | Seite „FAQ“, Anzeige nur mit `textContent` |
| Chatbot | `chatbot-regeln.md` → `index.ts` | Platzhalter `{{FAQ}}`, Prompt-Version **v5** |

**Rechte (RLS):**

| | ohne Login | Kunde | Admin |
|---|---|---|---|
| veröffentlichte lesen | ✅ | ✅ | ✅ |
| Entwürfe lesen | ❌ | ❌ | ✅ |
| anlegen / ändern / löschen | ❌ | ❌ | ✅ |

**Gegenprobe (alles bestanden):**
- Ohne Login und als Kunde: nur 6 veröffentlichte, Schreiben abgelehnt.
- FAQ mit `<script>`-Code: erscheint als **Text**, wird nicht ausgeführt (Schutz vor XSS).
- Neue Frage nur in der Datenbank → Radl kannte sie sofort („eine Quelle“ bewiesen).

**Live-Demo für die Präsentation (1 Minute):**
1. `admin.html` → Entwurf „Gibt es eine Weihnachtsaktion?“ → Status **Veröffentlicht** → **Speichern**.
2. Shop → **FAQ**: Die Frage ist da.
3. Radl fragen: „Gibt es zu Weihnachten eine Geschenkverpackung?“

---

## 4. Schritt 3 – SEO (Bonus)

**Das Problem:** Mein Shop ist **eine** Datei mit `#`-Adressen. Google ignoriert alles hinter `#` →
es sah nur **eine** Seite mit **einem** Titel.

**Die Lösung:** `tools/seo_seiten.py` erzeugt aus `index.html` eigene Seiten:

| Seite | Bekommt |
|---|---|
| `produkt-*.html` (5×) | eigener Titel, Beschreibung (≤ 160 Zeichen), canonical, Vorschau-Bild, **JSON-LD Product** |
| `faq.html` | eigener Titel, Beschreibung, **JSON-LD FAQPage** |
| Startseite | neuer Titel und Beschreibung, **JSON-LD OnlineStore** |
| `sitemap.xml` | Liste aller 7 Seiten für Google |
| `robots.txt` | Admin und Dashboard ausschließen |

- **JSON-LD** = strukturierte Daten für Google (Name, Preis, Marke, Frage/Antwort). Reine Daten, kein JavaScript.
- Fußlinks zeigen jetzt auf echte Seiten → Google kann ihnen folgen.
- Alt-Texte waren schon überall da.

**Mein ehrlicher Satz:**
> „`robots.txt` wirkt bei mir **nicht**, weil Suchmaschinen sie nur im Hauptordner der Domain lesen –
> mein Shop liegt unter `/mybike-shop/`. Die Verwaltung schützen `noindex` und RLS.“

**Regel:** Nach jeder Änderung an `index.html` → `python tools/seo_seiten.py` ausführen.

---

## 5. Schritt 4 – PageSpeed (15.12.2026, pagespeed.web.dev)

| Seite | Leistung | Barrierefreiheit | Best Practices | SEO |
|---|---|---|---|---|
| Startseite Mobil | **96** | 100 | 100 | 100 |
| Startseite Desktop | **100** | 100 | 100 | 100 |
| Produktseite Sattel Mobil | **99** | 100 | 100 | 100 |

**Warum so gut?**
- Bilder als **WebP**, höchstens 300 KB, mit `width`/`height` → kein Springen (CLS 0,002).
- `loading="lazy"` unterhalb des ersten Bildschirms.
- Keine fremden Skripte, kein CDN, keine Tracker ohne Einwilligung.

**Was Google noch vorschlägt (nicht kritisch):**
- „Cache-Dauer verlängern“ → geht bei GitHub Pages nicht (fest 10 Minuten).
- „Renderblockierende Anfragen“ → das CSS muss vor dem Anzeigen geladen sein.
- Mobile LCP 2,7 s (Ziel ≤ 2,5 s) → wird im Test mit langsamem 4G gemessen.

---

## 6. Drei Fragen, die kommen könnten

**„Warum nicht einfach WordPress?“**
> „Für 7 FAQ reicht eine Tabelle mit RLS. Kein Server, keine Plugins, keine Updates – und Shop und Chat nutzen dieselbe Quelle.“

**„Was passiert, wenn jemand HTML in eine Antwort schreibt?“**
> „Es wird nur als Text angezeigt (`textContent`). Getestet mit `<script>` – nichts ausgeführt.“

**„Kann ein Kunde die FAQ ändern?“**
> „Nein. Die Datenbank prüft die Rolle (RLS). Getestet: 0 Zeilen geändert, Anlegen abgelehnt.“

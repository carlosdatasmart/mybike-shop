# CMS-Plan MyBike (Tag 56, Schritt 1)

Stand: 15.12.2026 · Plan mit Claude erstellt, **von mir entschieden:** FAQ, gepflegt nur vom Admin.
**Gebaut am 15.12.2026 (Schritt 2)** – Gegenprobe siehe unten.

## 1. Welche Inhalte kommen ins CMS – und warum?

| Inhalt | Ins CMS? | Begründung |
|---|---|---|
| **FAQ** (häufige Fragen) | ✅ ja | ändert sich oft (Versand, Aktionen, Workshop), ist reiner Text, keine Personendaten; **Website und Chatbot lesen dieselbe Quelle** |
| Produkte (Name, Preis, Text) | schon erledigt | liegen seit Tag 50 in `products`, Admin pflegt sie in `admin.html` |
| Aktionsbanner | später | gute Erweiterung, für die Pflicht nicht nötig |
| Impressum, Datenschutz | ❌ nein | Rechtstexte ändern sich selten und sollen bewusst per Code + Prüfung geändert werden |
| Layout, Menü, Design | ❌ nein | bleibt im Code (CMS trennt Inhalt von Code) |

## 2. Wer pflegt?

**Nur die Rolle `admin`** (wie bisher, steht in `profiles.role`). Eine eigene Rolle „Redaktion“ ist für einen
Ein-Personen-Shop nicht nötig; sie wäre die nächste Ausbaustufe (Folie 29).

## 3. Inhaltsmodell: Tabelle `faq`

| Feld | Typ | Regel |
|---|---|---|
| `id` | Zahl | automatisch |
| `frage` | Text | 5–200 Zeichen |
| `antwort` | Text | 5–1000 Zeichen, **nur Klartext** (kein HTML, kein Markdown) |
| `reihenfolge` | Zahl | 1–999, kleinere Zahl steht oben |
| `status` | Text | nur `entwurf` oder `veroeffentlicht` |
| `aktualisiert_am` | Zeitpunkt | setzt die Datenbank selbst |

Keine Personendaten (kein „geändert von“), damit die Datenschutzerklärung nicht wachsen muss.

## 4. Rechtematrix (Regeln in der Datenbank per RLS)

| Aktion | Besucher | Kunde | Admin |
|---|---|---|---|
| Veröffentlichte FAQ lesen | ja | ja | ja |
| Entwürfe lesen | – | – | ja |
| Anlegen und ändern | – | – | ja |
| Veröffentlichen / zurückziehen | – | – | ja |
| Löschen | – | – | ja |

„Was nicht ausdrücklich erlaubt ist, ist verboten.“ Knopf ausblenden ist Komfort, Schutz macht die Datenbank.

## 5. So läuft es (eine Quelle für Website und Chatbot)

Admin (`admin.html`, Bereich „Inhalte: FAQ“) → Tabelle `faq` → Shop-Ansicht `#faq` (nur veröffentlicht)
→ Chatbot „Radl“ liest dieselben veröffentlichten FAQ bei jeder Frage (`{{FAQ}}`).

## 6. Bauschritte (Schritt 2)

1. `datenmodell.md` ergänzen (Projektregel: zuerst dort)
2. `supabase/faq.sql`: Tabelle, Rechte, RLS, 6 Start-FAQ aus bestehenden Shop-Fakten → im SQL Editor ausführen
3. `admin.html` + `js/admin.js`: FAQ anlegen, bearbeiten, veröffentlichen/zurückziehen, löschen (mit Rückfrage)
4. `index.html` + `js/faq.js`: Ansicht `#faq`, Link in Menü und Fuß, Anzeige nur mit `textContent`
5. Chatbot: zuerst `chatbot-regeln.md`, dann `index.ts` (`{{FAQ}}`, `PROMPT_VERSION` erhöhen), Funktion neu hochladen
6. Gegenprobe: als Admin, als Kunde, ohne Login, dazu eine FAQ mit `<script>`-Code (muss als Text erscheinen)
7. Doku: `CLAUDE.md`, `datenfluss-inventur.md` (keine Personendaten → Datenschutzerklärung bleibt gleich)

**Fertig, wenn:** Ich ändere eine Antwort im Admin-Bereich ohne Code, veröffentliche sie, und sie erscheint im Shop
**und** im Chat.

## 7. Gegenprobe (15.12.2026)

| Test | Erwartet | Ergebnis |
|---|---|---|
| Ohne Login lesen | nur veröffentlichte (6), keine Entwürfe | ✅ 6, Entwurf-Abfrage leer |
| Ohne Login anlegen / ändern / löschen | verboten | ✅ „permission denied“ |
| Als Kunde lesen | nur veröffentlichte | ✅ 6 sichtbar, 0 Entwürfe |
| Als Kunde ändern / löschen / anlegen | verboten | ✅ 0 Zeilen geändert/gelöscht, Anlegen von RLS abgelehnt |
| Als Admin | alle 7 inkl. Entwurf, anlegen funktioniert | ✅ |
| FAQ mit `<script>` und `<img onerror>` | erscheint als Text, wird nicht ausgeführt | ✅ als Text angezeigt, nichts ausgeführt |
| Neue FAQ nur in der Datenbank, dann Frage an Radl | Radl nennt die neue Antwort | ✅ „5 kostenlose Kundenparkplätze“ (Test danach gelöscht) |

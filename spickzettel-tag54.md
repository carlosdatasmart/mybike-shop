# Spickzettel – Präsentation Tag 54: Chatbot schärfen

MyBike ist ein **erfundener** Shop. Alle Namen und Daten sind Beispiele (z. B. Mia Beispiel).

---

## In einem Satz

> Radl kennt jetzt die echten Preise aus der Datenbank, holt bei Bedarf einen Menschen über ein Kontaktformular
> dazu, und der Admin sieht im Dashboard, was der Chat kostet – aber **nur** der Admin.

---

## Teil A – Produkte aus der Datenbank

**Problem vorher:** Die Preise standen fest in der Systemanweisung. Änderte sich ein Preis, war Radl veraltet.

**Lösung:** Bei jeder Frage lädt die Edge Function `chat` die aktiven Produkte aus der Tabelle `products`
und setzt sie an der Stelle `{{PRODUKTE}}` in die Anweisung ein.

**Die drei Sicherheitspunkte:**
1. **Claude hat keinen Zugang zur Datenbank.** Die Funktion liest und gibt Claude nur Text mit.
2. Sie liest mit dem **Publishable Key** (Rolle `anon`), also nur das, was jeder Besucher sehen darf (RLS).
3. Nur **aktive** Produkte und nur die **nötigen Spalten** (Name, Kategorie, Kurztext, Preis, Details).

**Beweis (Demo):** Preis des Sattels in `admin.html` auf 109,00 € geändert → Radl sagt sofort „109,00 €“,
ohne neuen Deploy. Danach zurück auf 119,00 €.

**Schutz gegen Tricks:** Alles zwischen `<produkte>` und `</produkte>` sind nur Daten. Steht dort etwas, das wie
eine Anweisung klingt, befolgt Radl es nicht (Schutz gegen Prompt Injection).

---

## Teil B – Kontaktformular im Chat

**Wann erscheint es?** Wenn jemand einen Menschen sprechen will, unzufrieden ist, sich beschwert,
etwas reklamieren oder zurückgeben will – oder wenn Radl die Antwort nicht sicher weiß.

**Welche Felder?** Nur **Name, E-Mail, Anliegen** (Datensparsamkeit). Am Formular stehen Zweck,
90-Tage-Frist und Link zum Datenschutz.

**So funktioniert es (Ablauf):**
```
Kunde fragt  →  Funktion chat  →  Claude antwortet im festen Format {antwort, aktion}
                                   aktion = "keine" oder "kontaktformular"
Chatfenster zeigt Formular  →  Daten an Funktion chat (typ "kontakt")
Funktion prüft Felder  →  speichert in Tabelle kontaktanfragen  →  Admin sieht sie im Dashboard
```

**Die vier Sicherheitspunkte:**
1. **Structured Outputs:** Claude muss im festen Format antworten.
2. **Feste Liste:** `aktion` gilt nur, wenn sie `keine` oder `kontaktformular` ist. Alles andere wird ignoriert.
3. **Die Website schreibt nie direkt in die Datenbank.** Nur die Funktion speichert – nach Prüfung.
4. Schutz gegen Spam: unsichtbares Fallenfeld, höchstens 3 Anfragen je Gespräch und 30 je Stunde.

**Datenschutz:** Lesen nur der Admin (RLS). Jede Anfrage wird nach **90 Tagen automatisch gelöscht** (pg_cron).
Die Formulardaten gehen **nicht** an Anthropic.

---

## Teil C – Dashboard für den Admin

**Was sieht der Admin?**
- Kosten **heute** und **im Monat**, Hochrechnung, Anteil vom Budget (5 $ im Monat)
- Kosten **je Gespräch** (Durchschnitt und teuerstes)
- **Tokens** (ein / aus), Antwortzeit, Gespräche und Fragen je Tag, Ansichten, Geräte
- **Fehler und Ablehnungen** mit Fehlercodes
- Kosten **je Modell und Prompt-Version** (v1 bis v4)
- **Kontaktanfragen** mit Knopf „Erledigt“

**Beispielzahlen (15.12.2026):** 27 Gespräche, 93 Fragen, Monat ≈ 0,025 $, Hochrechnung ≈ 0,05 $
= etwa **1 % vom Budget**. Eine Frage kostet ≈ 0,0004 $.

**Warum sind die Eingabe-Tokens so hoch?** (≈ 199.000 ein, ≈ 10.000 aus)
Die lange Systemanweisung mit der Produktliste wird bei **jeder** Frage mitgeschickt.

**Gefundener Fehler:** 7 × `schluessel_fehlt` am 14.12. – der API-Schlüssel war falsch benannt. Behoben.

---

## Bonus 2 – Antwortvorschlag mit Claude

**Was passiert?** Bei einer Kontaktanfrage klickt der Admin auf „Antwortvorschlag“. Claude schreibt einen Entwurf,
der Admin prüft und ändert ihn im Dashboard.

**Die drei Sicherheitspunkte:**
1. **Nur für Admins:** Die Funktion `chat` (`typ: "vorschlag"`) prüft `is_admin()` mit der Anmeldung des Admins.
2. **An Claude geht nur das maskierte Anliegen** (E-Mail, Telefon, IBAN unkenntlich) – **nie Name oder E-Mail**.
   Den Namen setzt erst der Browser an der Stelle `[Name]` ein.
3. **Nichts wird automatisch verschickt.** Der Entwurf wird nicht gespeichert. Bremse: höchstens 30 Entwürfe je Stunde.

---

## Bonus 3 – Antwort per E-Mail senden (Brevo)

**Ablauf:**
```
Admin prüft Entwurf + Betreff  →  „Per E-Mail senden …“  →  Bestätigung auf der Seite („Ja, jetzt senden“)
→  Funktion chat (typ "senden")  →  prüft is_admin()  →  liest Name + E-Mail AUS DER DATENBANK
→  Brevo verschickt  →  Anfrage wird „erledigt“
```

**Die fünf Sicherheitspunkte:**
1. **Nur der Admin** und **nur nach Bestätigung** („Das lässt sich nicht zurückholen“).
2. **Empfänger nur aus der Datenbank**, nie aus dem Browser – niemand kann eine fremde Adresse einschmuggeln.
3. **Platzhalter-Sperre:** Steht noch `[…]` im Text, wird nicht gesendet (Website **und** Funktion prüfen).
4. **Schlüssel nur in Supabase:** `BREVO_API_KEY` und `BREVO_ABSENDER` als Secrets – nie in Datei, Chat oder Screenshot.
5. **Bremse:** höchstens 20 E-Mails je Stunde, Text 10–5000 Zeichen. Der E-Mail-Text wird nicht gespeichert.

**Datenschutz:** Für den Versand gehen Name, E-Mail und Antworttext an Brevo (Anbieter in der EU) –
steht in der Datenschutzerklärung (`#datenschutz`).

**Fehlersuche am 15.12. (gute Geschichte für die Präsentation):**
- Secrets kann man **nicht lesen** – aber `supabase secrets list` zeigt eine **Prüfsumme (SHA256)**.
- `BREVO_API_KEY` und `BREVO_ABSENDER` hatten **dieselbe Prüfsumme** → in beiden stand derselbe Wert.
- Im Brevo-Konto gab es **keinen API-Schlüssel** → neuen erzeugt, nur in Supabase eingetragen.
- Danach: „Gesendet ✓“ und die E-Mail kam an.
- **Lernpunkt:** Man kann prüfen, *ob* ein Geheimnis stimmt, ohne es selbst zu sehen.

---

## Die Gegenprobe (wichtigster Punkt!)

> **Versteckt ist nicht geschützt.** Geschützt wird in der Datenbank, nicht auf der Website.

| Wer | Ergebnis |
|---|---|
| Admin | sieht alle Zahlen und Anfragen ✅ |
| Kunde | bekommt nur **Nullen**, sieht **keine** Anfragen, kann nichts ändern ✅ |
| Ohne Anmeldung | **„permission denied“** (401) ✅ |

**Warum klappt das?** Alle rufen **dieselbe** Funktion `chat_dashboard()` auf. Sie läuft mit den Rechten der
angemeldeten Person (`security invoker`). Die RLS-Regeln lassen nur den Admin die Daten lesen.

**Gegenprobe Bonus 3 (15.12.2026, direkt an der Funktion getestet, keine E-Mail verschickt):**

| Test | Ergebnis |
|---|---|
| Senden ohne Anmeldung | „Nur für Admins.“ (403) ✅ |
| Senden nur mit Publishable Key | „Nur für Admins.“ (403) ✅ |
| Text mit `[Name]` | „Im Text steht noch ein Platzhalter …“ (400) ✅ |
| Admin, nach Bestätigung | „Gesendet ✓“, E-Mail angekommen ✅ |

---

## Mögliche Fragen – kurze Antworten

**Wo ist der API-Schlüssel?**
Nur in Supabase (Edge Functions → Secrets). Nie in der Website, nie auf GitHub.

**Kann der Chatbot Kundendaten sehen?**
Nein. Er bekommt nur öffentliche Produktdaten. Auf „Wer hat zuletzt bestellt?“ antwortet er: kein Zugriff.

**Was passiert, wenn Claude etwas Falsches als aktion schickt?**
Die Funktion nimmt nur Werte aus der festen Liste an. Sonst gilt `keine`.

**Kann jemand die Tabelle kontaktanfragen direkt beschreiben?**
Nein. Besucher und Kunden haben kein Einfügen-Recht. Nur die Funktion auf dem Server darf einfügen.

**Was kostet der Chat?**
Mit Claude Haiku etwa 0,0004 $ pro Frage. Kostenbremse: höchstens 500 Zeichen je Frage,
die letzten 10 Nachrichten, höchstens 400 Tokens je Antwort.

**Wer hat die Systemanweisung geprüft?**
Entwurf von Claude, von mir geprüft am 15.12.2026 (Version v4).

**Schickt Claude die E-Mails selbst?**
Nein. Claude schreibt nur einen Entwurf. Senden kann nur der Admin, nach Prüfung und Bestätigung.

**Kann jemand über das Dashboard E-Mails an beliebige Adressen schicken?**
Nein. Der Browser schickt nur die Nummer der Anfrage. Die Adresse liest die Funktion aus der Datenbank.

**Bekommt Anthropic Name oder E-Mail der Kunden?**
Nein. Für den Vorschlag geht nur das maskierte Anliegen an Claude. Name und E-Mail gehen nur an Brevo – zum Versand.

---

## Demo-Ablauf (3–4 Minuten)

1. Live-Shop öffnen → Chat → KI-Hinweis zeigen → „Was kostet der Sattel?“ → Preis aus der Datenbank.
2. „Ich will mit einem Menschen sprechen.“ → Formular erscheint (mit Testdaten Mia Beispiel absenden).
3. `dashboard.html` als Admin → Kosten, Tokens, Versionen, neue Anfrage.
4. Bonus: „Antwortvorschlag“ → Entwurf prüfen → „Per E-Mail senden …“ → Bestätigung zeigen
   (an eine eigene Test-Adresse senden oder bei „Abbrechen“ stoppen).
5. Abmelden → `dashboard.html` → „Kein Zugriff“ (Gegenprobe).

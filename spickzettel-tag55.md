# Spickzettel Tag 55 – Rechtstexte für meinen Shop

MyBike ist ein erfundener Demo-Shop. Keine Rechtsberatung: Bei einem echten Shop prüfen Fachleute die Texte.

---

## 1. Worum ging es? (1 Satz)

> „Mein Shop braucht ein **Impressum** (wer bin ich?) und eine **Datenschutzerklärung** (was passiert mit deinen Daten?) –
> und beide müssen von **jeder Seite** aus erreichbar sein.“

| | Impressum | Datenschutzerklärung |
|---|---|---|
| Gesetz | § 5 DDG (früher TMG) | Art. 13 DSGVO, § 25 TDDDG (früher TTDSG) |
| Frage | Wer steht hinter dem Shop? | Welche Daten, wozu, wohin, wie lange, welche Rechte? |
| Bei MyBike | `#impressum` in `index.html` | `#datenschutz` in `index.html` |

---

## 2. Mein Vorgehen in 7 Schritten

1. **Eigene Liste:** Welche Daten sammelt mein Shop? (aus dem Kopf)
2. **Inventur aus dem Code** (`datenfluss-inventur.md`): Claude hat alle Dateien durchsucht –
   Browser-Speicher, Tabellen, Chat, externe Dienste – jeweils mit Fundstelle.
3. **Datenschutzerklärung** nach Art. 13 vervollständigt (12 Abschnitte).
4. **Impressum** nach § 5 DDG mit Platzhaltern `[…]` und Demo-Hinweis.
5. **Links im Fuß jeder Seite** – auch Admin und Dashboard, auch auf dem Handy.
6. **Regel in `CLAUDE.md`:** Neuer Dienst / neue Tabelle → Erklärung im selben Schritt anpassen + Stand-Datum.
7. **Testen und veröffentlichen:** develop → main, online geprüft.

**Mein ehrlicher Satz:**
> „Auf meiner Liste fehlte: **GitHub Pages speichert beim Aufruf die IP-Adresse** (Server in den USA).
> Die Inventur hat das gefunden – jetzt steht es in Abschnitt 2.“

---

## 3. Was die Inventur gefunden hat

| Bereich | Beispiele |
|---|---|
| **Browser** (localStorage, keine Cookies) | Warenkorb, Anmeldung, Banner-Entscheidung, Glücksrad, Workshop-Zähler, Statistik-Sitzung (nur mit Einwilligung) |
| **Datenbank** (Supabase, Frankfurt) | Konto + Adresse, Statistik (30 Tage), Chat-Protokoll (30 Tage), Kontaktanfragen (90 Tage) |
| **Dienste** | GitHub Pages (USA), Supabase, Anthropic (Chat), Brevo (E-Mail, EU) |
| **Überraschung** | Bestellungen werden **nicht** gespeichert – nur als Statistik-Ereignis. Das steht jetzt ehrlich drin. |

---

## 4. Die 12 Abschnitte der Datenschutzerklärung

1 Verantwortlicher · 2 Hosting · 3 Supabase · 4 Speicher im Browser · 5 Statistik · 6 Kundenkonto ·
7 Chat (KI) · 8 Kontaktformular + E-Mail · 9 Empfänger auf einen Blick · 10 Rechte + **Widerspruch** ·
11 Pflichtangaben / keine automatisierte Entscheidung · 12 Änderungen

Oben: **Stand-Datum** und **Demo-Hinweis**.

---

## 5. Demo-Ablauf (2–3 Minuten)

1. Live-Seite auf dem **Handy** öffnen, ganz nach unten scrollen → **Impressum** antippen.
   Zeigen: Platzhalter `[…]`, Demo-Hinweis, **kein** OS-Link.
2. Zurück, **Datenschutz** antippen → Stand-Datum zeigen.
3. **Abschnitt 4** (Browser-Speicher) zeigen: „Hier steht jeder Eintrag, den mein Shop im Browser ablegt.“
4. **Abschnitt 9** (Empfänger-Tabelle): „Wer bekommt Daten, wo, wie abgesichert.“
5. **Widerspruch-Kasten** zeigen: „Steht extra hervorgehoben, weil die DSGVO das verlangt.“
6. Kurz `admin.html` öffnen → auch dort Impressum und Datenschutz im Fuß.

---

## 6. Mögliche Fragen – und meine Antworten

**Warum steht GitHub in der Datenschutzerklärung?**
Weil GitHub Pages meine Website ausliefert und dabei die IP-Adresse jedes Besuchers verarbeitet – Server in den USA.

**Warum kein Cookie-Banner für den Warenkorb?**
Der Warenkorb ist technisch nötig für eine Funktion, die der Besucher selbst nutzt (§ 25 Abs. 2 TDDDG).
Einwilligung brauche ich nur für die Statistik – dafür gibt es das Banner.

**Warum ein eigener Kasten für den Widerspruch?**
Art. 21 DSGVO verlangt, dass auf das Widerspruchsrecht **getrennt von anderen Informationen** hingewiesen wird.

**Warum kein Link zur OS-Plattform der EU?**
Die EU hat die Plattform zur Online-Streitbeilegung abgeschaltet (seit 20.07.2025) – der Link wäre falsch.

**Warum DDG und nicht TMG?**
Das TMG wurde 2024 durch das Digitale-Dienste-Gesetz (DDG) ersetzt, das TTDSG heißt jetzt TDDDG.

**Was passiert bei einem neuen Dienst, z. B. Newsletter?**
Regel in `CLAUDE.md`: im selben Schritt die Datenschutzerklärung anpassen (Abschnitt, Browser-Tabelle,
Empfänger-Tabelle, Stand-Datum) und danach `datenfluss-inventur.md` nachziehen.

**Warum steht kein Google Analytics drin?**
Weil mein Shop es nicht nutzt. Nur reinschreiben, was wirklich passiert – keine kopierten Textbausteine.

**Ist das jetzt rechtssicher?**
Nein – es ist ein Demo-Shop und keine Rechtsberatung. Bei einem echten Shop würden Fachleute prüfen.

---

## 7. Was ich gelernt habe (Schlusssatz)

> „Die Datenschutzerklärung schreibt man nicht aus dem Kopf, sondern **aus dem Code**. Die Inventur hat
> Dinge gefunden, die ich vergessen hatte. Und weil sich der Shop weiterentwickelt, steht jetzt eine Regel
> in `CLAUDE.md`, damit die Erklärung immer aktuell bleibt.“

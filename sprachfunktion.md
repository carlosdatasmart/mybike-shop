# Sprachfunktion im Chat „Radl“ – technische Dokumentation

Stand: 15.12.2026 (Tag 57) · Plan und Begründung: [`sprachfunktion-plan.md`](sprachfunktion-plan.md)

## 1. Was die Funktion macht

Kunden können ihre Frage an den Chat-Assistenten **einsprechen** statt tippen. Der Browser wandelt die Stimme in Text um,
der Text erscheint im Eingabefeld, der Kunde prüft ihn und klickt auf **Senden**. Ab da läuft alles wie bei einer getippten
Frage: Edge Function `chat` → Claude → Antwort als Text.

Technisch ist das der erste Teil der „Kette“ aus der Präsentation (Folie 31): **Speech-to-Text**. Radl antwortet weiter
mit Text; ein Sprachmodell für gesprochene Antworten (Speech-to-Speech) gibt es nicht.

## 2. Ablauf

```mermaid
sequenceDiagram
    actor K as Kunde
    participant W as chat-widget.js
    participant B as Browser (Spracherkennung)
    participant H as Dienst des Browser-Herstellers
    participant F as Edge Function chat
    participant C as Claude
    K->>W: Klick auf 🎤
    W->>K: Sprach-Hinweis (nur beim 1. Mal)
    K->>W: „Verstanden – Mikrofon starten“
    W->>B: SpeechRecognition.start() (de-DE)
    B->>K: Browser fragt nach Mikrofon-Erlaubnis
    K->>B: spricht
    alt Erkennung auf dem Gerät
        B->>B: Sprache → Text lokal
    else normale Erkennung
        B->>H: Audio
        H->>B: Text
    end
    B->>W: onresult (Zwischen- und Endergebnis)
    W->>K: Text im Eingabefeld
    K->>W: prüft, klickt „Senden“
    W->>F: nur der TEXT (wie beim Tippen)
    F->>C: Frage
    C->>F: Antwort
    F->>W: Antwort → Chat (textContent)
```

1. **Knopf zeigen:** Beim Laden prüft `chat-widget.js`, ob `window.SpeechRecognition` oder `window.webkitSpeechRecognition`
   existiert. Nur dann wird 🎤 sichtbar (sonst bleibt `hidden`).
2. **Auf dem Gerät?** Gibt es `SpeechRecognition.available()`, fragt das Skript, ob Deutsch **lokal** verfügbar ist.
   Nur bei `"available"` wird `processLocally = true` gesetzt und der Hinweis sagt „direkt auf deinem Gerät“.
   Ein Download des Sprachpakets wird **nicht** ausgelöst.
3. **Hinweis:** Beim ersten Klick erscheint `#chat-sprach-hinweis`. Erst „Verstanden – Mikrofon starten“ startet die
   Erkennung. Gemerkt wird das nur in einer Variablen, solange die Seite offen ist (kein `localStorage`, kein Cookie).
4. **Zuhören:** `lang = "de-DE"`, `interimResults = true` (Text erscheint live), `continuous = false` (nach einer
   Sprechpause stoppt die Erkennung von selbst). Der Knopf ist rot (`aria-pressed="true"`), Status „Ich höre zu …“.
   Ein zweiter Klick auf 🎤 stoppt.
5. **Text ins Feld:** Das Ergebnis wird nur als `eingabe.value` gesetzt (nie als HTML), schon Getipptes bleibt davor
   stehen, alles wird auf **500 Zeichen** gekürzt; der Zeichenzähler läuft mit.
6. **Senden:** wie bisher. Beim Senden und beim Schließen des Chats wird eine laufende Erkennung mit `abort()`
   verworfen, damit kein spätes Ergebnis ins leere Feld rutscht.
7. **Fehler:** `onerror` zeigt eine deutsche Meldung im Chat (Klasse `chat-fehler`); Tippen geht immer weiter.
8. **Absicherung (16.12.2026, nach Test auf Android):** Chrome auf Android meldete die Erkennung auf dem Gerät als
   verfügbar, startete dann aber nicht – ohne Fehler, es passierte „nichts“. Darum:
   - sofort Status „Mikrofon wird gestartet …“,
   - startet die Erkennung nicht in **5 Sekunden**, wird sie abgebrochen,
   - scheitert der Versuch **auf dem Gerät**, startet der Chat einmal die **normale** Erkennung (für den Rest des Besuchs),
   - klappt auch das nicht: Meldung „Die Spracherkennung ist nicht gestartet …“,
   - 🎤 bricht auch während des Startens ab.

| Fehlercode | Meldung (gekürzt) |
|---|---|
| `not-allowed` | Kein Zugriff auf das Mikrofon … oder einfach tippen |
| `service-not-allowed` | Spracherkennung in diesem Browser gesperrt |
| `no-speech` | Ich habe nichts gehört |
| `audio-capture` | Kein Mikrofon gefunden |
| `network` | braucht eine Internetverbindung |
| `language-not-supported` | Deutsch wird hier nicht erkannt |

## 3. Beteiligte Dateien

| Datei | Was dort steht |
|---|---|
| `website/index.html` | 🎤-Knopf `#chat-mikro`, Statuszeile `#chat-sprach-status`, Hinweis `#chat-sprach-hinweis` im Chat-Formular; Datenschutzerklärung Abschnitt 7 „Frage einsprechen“ und Zeile in „Empfänger auf einen Blick“ |
| `website/js/chat-widget.js` | Abschnitt „Sprachfunktion (Tag 57)“: `spracheStarten()`, `spracheStoppen()`, Fehlertexte |
| `website/css/shop.css` | Abschnitt „Sprachfunktion im Chat“: Knopf, rotes Pulsieren (aus bei `prefers-reduced-motion`), Hinweis |
| `datenfluss-inventur.md` | neue Zeilen „Spracheingabe“ und „Browser-Hersteller“ |
| `CLAUDE.md` | Regeln „Sprachfunktion im Chat (Tag 57)“ |

**Nicht geändert:** Edge Function `chat`, Datenbank, Systemanweisung, Content-Security-Policy. Die Spracherkennung
ist eine Funktion des Browsers; die Seite selbst baut keine Verbindung zu einem Sprachdienst auf, deshalb braucht
`connect-src` keinen neuen Eintrag.

## 4. Wohin geht das Audio?

| Situation | Audio geht an | MyBike bekommt |
|---|---|---|
| Chrome mit Erkennung auf dem Gerät | **niemanden**, bleibt auf dem Gerät | nur Text |
| Chrome (normal) | Google | nur Text |
| Edge | Microsoft | nur Text |
| Safari (Mac, iPhone) | Apple (je nach System auch auf dem Gerät) | nur Text |
| Firefox | – (kein 🎤) | – |

- MyBike, Supabase und Anthropic bekommen **nie** Audio, nur den Text, den der Kunde selbst abschickt.
- Mit den Browser-Herstellern hat MyBike **keinen Vertrag**; die Verarbeitung läuft zwischen Kunde und Hersteller.
  Darum steht sie transparent in der Datenschutzerklärung und im Hinweis vor dem ersten Einsprechen.

## 5. Datenschutz-Bewertung (Schritt 3)

| Frage | Ergebnis | Umgesetzt |
|---|---|---|
| Neuer Empfänger? | ja: Browser-Hersteller, oft USA | Abschnitt 7 + Empfänger-Tabelle, Inventur |
| Hinweis im Chat nötig? | ja, vor dem ersten Einsprechen (Transparenz, Folie 38) | `#chat-sprach-hinweis` |
| Biometrische Daten (Art. 9)? | nein: keine Erkennung von Personen, nur Inhalt | in der Erklärung begründet |
| Aufnahme gespeichert? | nein | in Hinweis und Erklärung |
| Rechtsgrundlage | ausdrücklicher Wunsch des Kunden (§ 25 Abs. 2 Nr. 2 TDDDG, Art. 6 Abs. 1 lit. a DSGVO) | in der Erklärung |
| Neuer Browser-Speicher? | nein | Tabelle „Speicher“ unverändert |
| KI-Hinweis (Art. 50 KI-VO) | bleibt vor der ersten Frage, unverändert | – |

Keine Rechtsberatung: Bei einem echten Shop prüfen Fachleute die Texte.

## 6. Kosten

**0 €.** Kein neuer Dienst, kein Schlüssel, keine Änderung an der Edge Function. Die Kosten je Frage an Claude bleiben
gleich, weil nur Text ankommt (Kostenbremse 500 Zeichen gilt weiter).

## 7. Grenzen

- **Nicht in jedem Browser:** Firefox hat keine Spracherkennung → kein 🎤. Auf iPhones hängt es von iOS/Safari ab.
- **Qualität** hängt von Mikrofon, Umgebung und Aussprache ab; Markennamen (z. B. „Asfaltia“) werden oft falsch
  erkannt → darum wird **nicht automatisch gesendet**.
- **Internet nötig**, außer bei Erkennung auf dem Gerät.
- **Nur Deutsch** (`de-DE`).
- **Kein Einfluss** darauf, was der Browser-Hersteller mit dem Audio macht.
- **HTTPS oder localhost** nötig, sonst erlaubt der Browser das Mikrofon nicht (GitHub Pages ist HTTPS).
- Im eingebauten Browser von Claude Desktop ist das Mikrofon gesperrt → dort nur Fehlermeldung.

## 8. Tests (15.12.2026)

| Test | Ergebnis |
|---|---|
| Chrome, echtes Mikrofon: Frage einsprechen → Text im Feld → Senden → Antwort | ✅ (von mir getestet) |
| Simulierte Erkennung: Zwischenergebnis „Was kostet“ → „Was kostet der Versand“ → Senden → Radl antwortet | ✅ |
| Hinweis nur beim ersten Klick, „Abbrechen“ schließt ihn | ✅ |
| Mikrofon gesperrt → Meldung „Kein Zugriff auf das Mikrofon …“, Chat geht weiter | ✅ |
| Feld nach dem Senden leer (kein spätes Ergebnis) | ✅ |
| 320 px Breite: alles sichtbar, kein seitliches Scrollen | ✅ |
| Keine Konsolenfehler, keine CSP-Meldung | ✅ |
| Android + Chrome, echtes Mikrofon (16.12.) | ✅ (von mir getestet, nach erstem Fehlversuch) |
| Simuliert: Erkennung auf dem Gerät hängt → nach 5 s normale Erkennung → Text im Feld | ✅ |
| Simuliert: Erkennung auf dem Gerät meldet Fehler → normale Erkennung → Text im Feld | ✅ |
| Simuliert: nichts startet → klare Meldung statt Stille | ✅ |
| Simuliert: normales Gerät ohne lokale Erkennung → unverändert | ✅ |

## 9. So testest du selbst

1. Chrome oder Edge → Shop öffnen → **💬 Fragen? Chat** → **Verstanden**.
2. **🎤** → Hinweis lesen → **Verstanden – Mikrofon starten** → Mikrofon erlauben.
3. „Wie funktioniert das Glücksrad?“ sagen → Text prüfen → **Senden**.
4. Gegenprobe in Firefox: kein 🎤, Chat funktioniert normal.

# Plan: Sprachfunktion im Chat „Radl“ (Tag 57, Schritt 1)

Stand: 15.12.2026 · Plan mit Claude erstellt, **von mir entschieden:** Browser-Erkennung, Text erst ins Feld,
Hinweis beim ersten Klick. **Gebaut und getestet am 15.12.2026** – Doku: `sprachfunktion.md`.

## 1. Auftrag (Mail der Geschäftsführung)

Kunden sprechen ihre Frage ein, statt zu tippen. Das Gesprochene kommt als **Text** im Chat an und wird ganz normal
beantwortet. Bedingungen: **kostenlos** (keine neuen bezahlten Dienste), **Datenschutz prüfen**, **technisch dokumentieren**.

## 2. Meine Überlegungen vorab

| Frage | Meine Antwort |
|---|---|
| Wie sieht es für den Kunden aus? | Mikrofon-Knopf 🎤 neben „Senden“. Während er zuhört, ist er rot und zeigt „Ich höre zu …“. |
| Wird sofort gesendet? | **Nein.** Der Text erscheint im Eingabefeld; der Kunde prüft, korrigiert und klickt selbst auf „Senden“. |
| Brauchen wir Speech-to-Speech (Folie 31)? | **Nein.** Radl antwortet mit Text. Wir brauchen nur den ersten Teil der „Kette“: Speech-to-Text. |
| Wohin geht das Audio? | Zum Spracherkennungsdienst des **Browsers** – nicht zu MyBike, nicht zu Supabase, nicht zu Claude. |

## 3. Wege im Vergleich und Entscheidung

| Weg | Kosten | Wohin geht das Audio? | Bewertung |
|---|---|---|---|
| **A · Web Speech API des Browsers** | 0 €, kein Schlüssel | Chrome: Google, Edge: Microsoft, Safari: Apple – oder **auf dem Gerät**, wenn der Browser das kann | ✅ **gewählt** |
| B · Whisper-Modell im Browser (WASM) | 0 € | bleibt auf dem Gerät | ❌ 40+ MB Download, CSP lockern (`wasm-unsafe-eval`), auf Handys langsam |
| C · Bezahlte API (z. B. Whisper-API) | pro Minute | an den Anbieter | ❌ verboten (kostenpflichtig, Schlüssel nötig) |
| D · Diktierfunktion des Geräts | 0 € | Gerätehersteller | geht heute schon, ist aber keine Funktion **des Shops** |

**Begründung für A:** kostenlos, kein Schlüssel, keine neue Server-Funktion, keine Änderung an der Edge Function,
kleiner Code (nur `chat-widget.js`, `index.html`, `shop.css`). Der Datenschutz lässt sich klar beschreiben.
**Grenze:** Firefox (und manche Browser) haben keine Spracherkennung → der Knopf erscheint dort **gar nicht**,
Tippen geht wie bisher.

## 4. Ablauf (so soll es laufen)

1. Chat öffnen → KI-Hinweis bestätigen (wie bisher, unverändert).
2. Kunde klickt 🎤. **Beim ersten Klick** erscheint ein kurzer Sprach-Hinweis:
   „Deine Stimme wird von deinem Browser in Text umgewandelt, je nach Browser über einen Dienst von Google, Microsoft
   oder Apple. MyBike speichert keine Aufnahme. Mehr im Datenschutz.“ → Knopf „Verstanden – Mikrofon starten“.
3. Der Browser fragt nach der **Mikrofon-Erlaubnis** (das macht der Browser selbst, nicht wir).
4. Kunde spricht auf Deutsch (`lang = "de-DE"`). Zwischenergebnisse erscheinen live im Feld.
5. Pause/Ende → Erkennung stoppt automatisch; erneuter Klick auf 🎤 stoppt sofort.
6. Text steht im Feld (höchstens 500 Zeichen, wie beim Tippen) → Kunde prüft → **Senden** → normale Antwort von Radl.
7. Fehler (keine Erlaubnis, nichts gehört, kein Netz) → kurze deutsche Meldung im Chat, Tippen geht weiter.

**Auf dem Gerät, wenn möglich:** Bietet der Browser Erkennung auf dem Gerät an (neuere Chrome-Versionen), nutzen wir
sie; sonst die normale Erkennung des Browsers. Das wird **erkannt, nicht vorausgesetzt**.

## 5. Beteiligte Dateien

| Datei | Änderung |
|---|---|
| `website/index.html` | 🎤-Knopf im Chat-Formular, Sprach-Hinweis (versteckt), Datenschutzerklärung ergänzen + Stand-Datum |
| `website/js/chat-widget.js` | Spracherkennung starten/stoppen, Text ins Feld, Fehlermeldungen, Hinweis beim 1. Klick |
| `website/css/shop.css` | Aussehen des Knopfs (auch „hört zu“), ab 320 px Breite |
| `datenfluss-inventur.md` | neue Zeile: Stimme → Browser-Hersteller |
| `sprachfunktion.md` (neu) | technische Doku (Schritt 4) |
| `CLAUDE.md` | Regel für die Sprachfunktion |
| **nicht** geändert | Edge Function, Datenbank, Systemanweisung, CSP (der Browser spricht selbst mit seinem Dienst) |

## 6. Datenschutz (Schritt 3) – erste Bewertung

| Punkt | Bewertung | Maßnahme |
|---|---|---|
| Neuer Empfänger der Stimme (Google/Microsoft/Apple, ggf. USA) | **ja, neu** → Regel aus Tag 55 greift | Abschnitt in der Datenschutzerklärung, Tabelle „Empfänger“, Stand-Datum |
| Stimme = biometrische Daten? (Folie 38, Art. 9) | **nein**: wir erkennen keine Person, nur den Inhalt | in der Erklärung so begründen |
| Aufnahme gespeichert? | **nein**, MyBike bekommt nur den fertigen Text | im Hinweis und in der Erklärung sagen |
| Text der Frage | wie getippte Fragen → `chat_protokoll` (maskiert, 30 Tage) | nichts Neues |
| Einwilligung | Kunde klickt selbst 🎤 + Hinweis + Browser-Erlaubnis | Rechtsgrundlage nennen (Einwilligung, Art. 6 Abs. 1 a) |
| Browser-Speicher | **kein neuer Eintrag**: Hinweis gilt nur, solange die Seite offen ist | Tabelle „Speicher“ bleibt gleich |
| KI-Hinweis im Chat | bleibt vor der ersten Frage, unverändert | – |

## 7. Tests (Schritt 2 fertig, wenn …)

- [ ] Chrome/Edge: 🎤 → Hinweis → Erlaubnis → gesprochene Frage steht im Feld → Senden → Radl antwortet
- [ ] Firefox: kein 🎤-Knopf, Chat funktioniert wie bisher
- [ ] Mikrofon verweigert → verständliche Meldung, Tippen geht
- [ ] Handy-Breite 320 px: Knopf passt, verdeckt nichts
- [ ] Keine Konsolenfehler, keine CSP-Meldung, Texte nur mit `textContent`
- [ ] Erst auf `develop` testen, dann nach `main`

**Fertig, wenn:** Eine gesprochene Frage erscheint als Text im Chat und wird beantwortet – und Datenschutzerklärung
und Doku sagen ehrlich, wohin die Stimme geht.

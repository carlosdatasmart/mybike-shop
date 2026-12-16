/* ==========================================================
   MyBike – Chat-Assistent „Radl“ (Tag 53)
   Das Fenster steht in index.html (#chat-fenster), hier nur das Verhalten.

   - Vor der ersten Frage: KI-Hinweis (KI-Verordnung Art. 50).
   - Die Fragen gehen an die Edge Function "chat" bei Supabase.
     Dort liegt der API-Schlüssel – NIE hier in der Website.
   - Antworten werden nur als Text eingesetzt (textContent), nie als HTML.
   - Im Browser wird nichts gespeichert: Der Verlauf lebt nur, solange
     die Seite offen ist.
   - Solange das Statistik-Banner sichtbar ist, bleibt der Chat-Knopf
     ausgeblendet (er soll das Banner nicht verdecken).
   - Tag 54: Meldet die Funktion aktion "kontaktformular", erscheint im Chat
     ein Formular (Name, E-Mail, Anliegen). Es geht mit typ "kontakt" an
     dieselbe Funktion; sie prüft und speichert. Die Website selbst schreibt
     nie direkt in die Datenbank.
   - Tag 57: Sprachfunktion. Der Browser macht aus der Stimme Text (Web Speech API,
     kostenlos, kein Schlüssel). Der Text landet im Eingabefeld, gesendet wird erst
     mit „Senden“. MyBike bekommt nie Audio. Ohne Unterstützung (z. B. Firefox)
     bleibt der Mikrofon-Knopf verborgen. Details: sprachfunktion.md
   ========================================================== */
(() => {
  const MAX_ZEICHEN = 500;
  const MAX_VERLAUF = 10;          // die Funktion nimmt ohnehin nur die letzten 10
  const WARTEZEIT_MS = 25000;

  const start = document.getElementById("chat-start");
  const fenster = document.getElementById("chat-fenster");
  if (!start || !fenster) return;

  const konfig = typeof SUPABASE_KONFIG === "object" ? SUPABASE_KONFIG : null;
  if (!konfig || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(konfig.url)) return;   // ohne Supabase kein Chat
  const CHAT_ADRESSE = konfig.url + "/functions/v1/chat";

  const schliessen = document.getElementById("chat-schliessen");
  const hinweis = document.getElementById("chat-hinweis");
  const verstanden = document.getElementById("chat-verstanden");
  const verlaufBox = document.getElementById("chat-verlauf");
  const schnell = document.getElementById("chat-schnell");
  const formular = document.getElementById("chat-formular");
  const eingabe = document.getElementById("chat-text");
  const zaehler = document.getElementById("chat-zaehler");
  const senden = document.getElementById("chat-senden");
  const banner = document.getElementById("statistik-banner");

  const gespraechId = crypto.randomUUID();
  const verlauf = [];              // [{ rolle: "user"|"assistant", text }]
  let frageNr = 0;
  let wartet = false;

  // ---------- Öffnen und Schließen ----------
  function oeffnen() {
    fenster.hidden = false;
    start.setAttribute("aria-expanded", "true");
    start.hidden = true;
    (hinweis.hidden ? eingabe : verstanden).focus();
  }

  function zu() {
    spracheStoppen(true);
    fenster.hidden = true;
    start.setAttribute("aria-expanded", "false");
    startKnopfAnpassen();
    start.focus();
  }

  // Chat-Knopf nur zeigen, wenn das Fenster zu ist UND kein Statistik-Banner offen ist
  function startKnopfAnpassen() {
    const bannerOffen = banner && !banner.hidden;
    start.hidden = !fenster.hidden || bannerOffen;
  }

  start.addEventListener("click", oeffnen);
  schliessen.addEventListener("click", zu);
  fenster.addEventListener("keydown", (e) => { if (e.key === "Escape") zu(); });
  if (banner) new MutationObserver(startKnopfAnpassen).observe(banner, { attributes: true, attributeFilter: ["hidden"] });
  startKnopfAnpassen();

  // ---------- KI-Hinweis bestätigen ----------
  verstanden.addEventListener("click", () => {
    hinweis.hidden = true;
    verlaufBox.hidden = false;
    schnell.hidden = false;
    formular.hidden = false;
    blase("assistant", "Hallo! Ich bin Radl, der KI-Assistent von MyBike. Frag mich zu Produkten, Preisen, Versand, " +
      "Rückgabe, Glücksrad oder Workshop.", false);
    eingabe.focus();
  });

  // ---------- Nachrichten anzeigen ----------
  function blase(rolle, text, merken = true, klasse = "") {
    const p = document.createElement("p");
    p.className = `chat-blase chat-${rolle === "user" ? "ich" : "bot"} ${klasse}`.trim();
    const wer = document.createElement("span");
    wer.className = "sr-only";
    wer.textContent = rolle === "user" ? "Du: " : "Radl: ";
    p.append(wer, document.createTextNode(text));
    verlaufBox.append(p);
    verlaufBox.scrollTop = verlaufBox.scrollHeight;
    if (merken) {
      verlauf.push({ rolle, text });
      if (verlauf.length > MAX_VERLAUF) verlauf.splice(0, verlauf.length - MAX_VERLAUF);
    }
    return p;
  }

  // ---------- Frage senden ----------
  async function fragen(text) {
    text = text.trim();
    if (!text || wartet) return;
    if (text.length > MAX_ZEICHEN) {
      blase("assistant", `Bitte höchstens ${MAX_ZEICHEN} Zeichen.`, false, "chat-fehler");
      return;
    }

    spracheStoppen(true);           // beim Senden nichts mehr nachträglich ins Feld schreiben
    wartet = true;
    senden.disabled = true;
    schnell.hidden = true;
    frageNr += 1;
    blase("user", text);
    eingabe.value = "";
    zaehlerAnpassen();
    const tippt = blase("assistant", "Radl schreibt …", false, "chat-tippt");

    const abbruch = new AbortController();
    const uhr = setTimeout(() => abbruch.abort(), WARTEZEIT_MS);
    try {
      const antwort = await fetch(CHAT_ADRESSE, {
        method: "POST",
        // Nur der öffentliche Publishable Key (wie bei der Datenbank) – nie ein Secret Key
        headers: {
          "Content-Type": "application/json",
          "apikey": konfig.publishableKey,
          "Authorization": "Bearer " + konfig.publishableKey,
        },
        body: JSON.stringify({
          nachrichten: verlauf,
          gespraech_id: gespraechId,
          frage_nr: frageNr,
          seite: /^#[a-z0-9-]{1,40}$/.test(location.hash) ? location.hash : (document.body.dataset.startansicht ? "#" + document.body.dataset.startansicht : "#start"),
          geraet: matchMedia("(max-width: 768px)").matches ? "mobil" : "desktop",
        }),
        signal: abbruch.signal,
      });
      const daten = await antwort.json().catch(() => ({}));
      tippt.remove();
      if (antwort.ok && typeof daten.antwort === "string") {
        blase("assistant", daten.antwort);
        if (daten.aktion === "kontaktformular") kontaktFormularZeigen();
      } else {
        verlauf.pop();             // unbeantwortete Frage nicht weiterschicken
        blase("assistant", typeof daten.fehler === "string" ? daten.fehler
          : "Der Chat ist gerade nicht erreichbar. Bitte später noch einmal versuchen.", false, "chat-fehler");
      }
    } catch (fehler) {
      tippt.remove();
      verlauf.pop();
      blase("assistant", "Der Chat ist gerade nicht erreichbar. Bitte später noch einmal versuchen " +
        "oder an info@mybike.example schreiben.", false, "chat-fehler");
    } finally {
      clearTimeout(uhr);
      wartet = false;
      senden.disabled = false;
      if (!kontaktOffen) eingabe.focus();   // beim Formular bleibt der Cursor im Feld „Name“
    }
  }

  // ---------- Kontaktformular (Tag 54) ----------
  let kontaktOffen = false;
  let formularNr = 0;

  function feld(beschriftung, element, id) {
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = beschriftung;
    element.id = id;
    return [label, element];
  }

  function kontaktFormularZeigen() {
    if (kontaktOffen) return;            // höchstens ein offenes Formular
    kontaktOffen = true;
    formularNr += 1;
    const n = formularNr;

    const form = document.createElement("form");
    form.className = "chat-kontakt";
    form.noValidate = true;

    const titel = document.createElement("p");
    titel.className = "chat-kontakt-titel";
    titel.textContent = "Kontakt zum MyBike-Team";

    const zweck = document.createElement("p");
    zweck.className = "chat-kontakt-zweck";
    zweck.append("Ein Mensch aus unserem Team antwortet dir per E-Mail. Wir speichern Name, E-Mail und Anliegen nur dafür " +
      "und löschen sie nach 90 Tagen. ");
    const link = document.createElement("a");
    link.href = "#datenschutz";
    link.textContent = "Datenschutz";
    zweck.append(link);

    const name = document.createElement("input");
    name.type = "text"; name.maxLength = 100; name.required = true; name.autocomplete = "name";
    const email = document.createElement("input");
    email.type = "email"; email.maxLength = 200; email.required = true; email.autocomplete = "email";
    const anliegen = document.createElement("textarea");
    anliegen.rows = 3; anliegen.maxLength = 1000; anliegen.required = true;
    anliegen.placeholder = "Worum geht es? (mindestens 10 Zeichen)";

    // Falle für Programme: für Menschen unsichtbar, darf leer bleiben.
    // Bewusst ein Name ohne Bedeutung: Felder wie "website" füllt das Autofill des Browsers
    // sonst selbst aus – dann würde eine echte Anfrage still verworfen.
    const falle = document.createElement("input");
    falle.type = "text"; falle.name = "mb-feld-7"; falle.tabIndex = -1; falle.autocomplete = "off";
    falle.className = "chat-falle"; falle.setAttribute("aria-hidden", "true");

    const meldung = document.createElement("p");
    meldung.className = "chat-kontakt-meldung";
    meldung.setAttribute("aria-live", "polite");

    const absenden = document.createElement("button");
    absenden.type = "submit";
    absenden.className = "button";
    absenden.textContent = "Absenden";

    form.append(titel, zweck,
      ...feld("Name", name, `kontakt-name-${n}`),
      ...feld("E-Mail", email, `kontakt-email-${n}`),
      ...feld("Anliegen", anliegen, `kontakt-anliegen-${n}`),
      falle, meldung, absenden);
    verlaufBox.append(form);
    verlaufBox.scrollTop = verlaufBox.scrollHeight;
    name.focus();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const werte = { name: name.value.trim(), email: email.value.trim(), anliegen: anliegen.value.trim() };
      if (!werte.name || !email.checkValidity() || !werte.email || werte.anliegen.length < 10) {
        meldung.textContent = "Bitte Name, gültige E-Mail und ein Anliegen (mindestens 10 Zeichen) angeben.";
        return;
      }
      absenden.disabled = true;
      meldung.textContent = "Wird gesendet …";
      try {
        const antwort = await fetch(CHAT_ADRESSE, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": konfig.publishableKey,
            "Authorization": "Bearer " + konfig.publishableKey,
          },
          body: JSON.stringify({ typ: "kontakt", ...werte, website: falle.value, gespraech_id: gespraechId }),
        });
        const daten = await antwort.json().catch(() => ({}));
        if (antwort.ok && daten.ok) {
          form.remove();
          kontaktOffen = false;
          blase("assistant", "Danke! Deine Anfrage ist angekommen. Jemand aus dem MyBike-Team meldet sich per E-Mail bei dir.", false);
        } else {
          meldung.textContent = typeof daten.fehler === "string" ? daten.fehler
            : "Das hat nicht geklappt. Bitte schreib an info@mybike.example.";
          absenden.disabled = false;
        }
      } catch {
        meldung.textContent = "Keine Verbindung. Bitte später erneut versuchen oder an info@mybike.example schreiben.";
        absenden.disabled = false;
      }
    });
  }

  formular.addEventListener("submit", (e) => {
    e.preventDefault();
    fragen(eingabe.value);
  });

  // Enter sendet, Umschalt+Enter macht eine neue Zeile
  eingabe.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      fragen(eingabe.value);
    }
  });

  schnell.addEventListener("click", (e) => {
    const knopf = e.target.closest("button");
    if (knopf) fragen(knopf.textContent);
  });

  // ---------- Sprachfunktion (Tag 57) ----------
  // Kette aus Folie 31, nur der erste Teil: Speech-to-Text macht der Browser,
  // die Antwort kommt wie immer als Text von Radl.
  const Erkennung = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mikro = document.getElementById("chat-mikro");
  const sprachHinweis = document.getElementById("chat-sprach-hinweis");
  const sprachOk = document.getElementById("chat-sprach-ok");
  const sprachAbbrechen = document.getElementById("chat-sprach-abbrechen");
  const sprachStatus = document.getElementById("chat-sprach-status");
  const sprachOrt = document.getElementById("chat-sprach-ort");
  let erkennung = null;
  let hoertZu = false;
  let hinweisGelesen = false;   // nur im Speicher der Seite, nichts im Browser gespeichert
  let aufDemGeraet = false;     // true, wenn der Browser ohne Server erkennen kann

  const FEHLER_TEXT = {
    "not-allowed": "Kein Zugriff auf das Mikrofon. Du kannst es in den Browser-Einstellungen erlauben – oder einfach tippen.",
    "service-not-allowed": "Die Spracherkennung ist in diesem Browser gesperrt. Bitte tippe deine Frage.",
    "no-speech": "Ich habe nichts gehört. Klick noch einmal auf 🎤 und sprich deutlich.",
    "audio-capture": "Kein Mikrofon gefunden. Bitte tippe deine Frage.",
    "network": "Die Spracherkennung braucht eine Internetverbindung. Bitte tippe deine Frage.",
    "language-not-supported": "Deutsch wird hier nicht erkannt. Bitte tippe deine Frage.",
  };

  if (Erkennung && mikro) {
    mikro.hidden = false;
    // Erkennung auf dem Gerät, wenn der Browser sie schon bereithält (neuere Chrome-Versionen).
    // Wir lösen keinen Download aus; sonst nutzt der Browser seinen normalen Dienst.
    if (typeof Erkennung.available === "function") {
      Erkennung.available({ langs: ["de-DE"], processLocally: true })
        .then((stand) => {
          if (stand === "available") {
            aufDemGeraet = true;
            sprachOrt.textContent = "direkt auf deinem Gerät, ohne Server";
          }
        })
        .catch(() => {});
    }
    mikro.addEventListener("click", () => {
      if (hoertZu || erkennung) { spracheStoppen(); return; }   // auch während des Startens abbrechbar
      if (!hinweisGelesen) { sprachHinweis.hidden = false; sprachOk.focus(); return; }
      spracheStarten();
    });
    sprachOk.addEventListener("click", () => {
      hinweisGelesen = true;
      sprachHinweis.hidden = true;
      spracheStarten();
    });
    sprachAbbrechen.addEventListener("click", () => {
      sprachHinweis.hidden = true;
      mikro.focus();
    });
  }

  // lokal = Erkennung auf dem Gerät versuchen. Manche Browser (z. B. Chrome auf Android) melden sie als
  // verfügbar, starten dann aber nicht – ohne Fehler. Darum: Zeitgrenze und Rückfall auf die normale Erkennung.
  function spracheStarten(lokal = aufDemGeraet) {
    if (hoertZu || wartet || erkennung) return;
    const diese = new Erkennung();
    erkennung = diese;
    diese.lang = "de-DE";
    diese.interimResults = true;          // Zwischenergebnisse live im Feld zeigen
    diese.continuous = false;             // nach einer Sprechpause von selbst aufhören
    diese.maxAlternatives = 1;
    const mitLokal = lokal && "processLocally" in diese;
    if (mitLokal) diese.processLocally = true;

    const vorher = eingabe.value.trim();  // schon Getipptes bleibt stehen
    let gestartet = false;
    let fehlerGezeigt = false;
    let nochmalOhneLokal = false;
    sprachStatus.textContent = "Mikrofon wird gestartet …";

    // Startet die Erkennung nicht innerhalb von 5 Sekunden, abbrechen (onend entscheidet, wie es weitergeht)
    const wachhund = setTimeout(() => { if (!gestartet) diese.abort(); }, 5000);

    diese.onstart = () => {
      gestartet = true;
      clearTimeout(wachhund);
      hoertZu = true;
      mikro.setAttribute("aria-pressed", "true");
      mikro.setAttribute("aria-label", "Zuhören beenden");
      mikro.title = "Zuhören beenden";
      sprachStatus.textContent = "Ich höre zu …";
    };
    diese.onresult = (e) => {
      let gesprochen = "";
      for (const ergebnis of e.results) gesprochen += ergebnis[0].transcript;
      // Nur als Text ins Feld (value), nie als HTML; höchstens 500 Zeichen wie beim Tippen
      eingabe.value = (vorher ? vorher + " " : "") + gesprochen.trim();
      eingabe.value = eingabe.value.slice(0, MAX_ZEICHEN);
      zaehlerAnpassen();
    };
    diese.onerror = (e) => {
      if (e.error === "aborted") return;
      // Auf dem Gerät fehlgeschlagen (nicht wegen Erlaubnis oder Stille)? Dann einmal normal versuchen.
      if (mitLokal && !["not-allowed", "no-speech"].includes(e.error)) { nochmalOhneLokal = true; return; }
      fehlerGezeigt = true;
      blase("assistant", FEHLER_TEXT[e.error] || "Die Spracherkennung hat nicht geklappt. Bitte tippe deine Frage.",
        false, "chat-fehler");
    };
    diese.onend = () => {
      clearTimeout(wachhund);
      hoertZu = false;
      erkennung = null;
      if (!gestartet && mitLokal && !fehlerGezeigt) nochmalOhneLokal = true;
      if (nochmalOhneLokal && diese.onresult) {   // onresult = null heißt: verworfen (Senden/Schließen)
        aufDemGeraet = false;                     // für den Rest des Besuchs nur noch normale Erkennung
        spracheStarten(false);
        return;
      }
      if (!gestartet && !fehlerGezeigt && diese.onresult) {
        blase("assistant", "Die Spracherkennung ist nicht gestartet. Bitte versuch es noch einmal oder tippe deine Frage.",
          false, "chat-fehler");
      }
      mikro.setAttribute("aria-pressed", "false");
      mikro.setAttribute("aria-label", "Frage einsprechen");
      mikro.title = "Frage einsprechen";
      sprachStatus.textContent = eingabe.value.trim() ? "Bitte prüfen, dann senden." : "";
      eingabe.focus();
    };
    try {
      diese.start();
    } catch {
      clearTimeout(wachhund);
      erkennung = null;
      sprachStatus.textContent = "";
      blase("assistant", "Die Spracherkennung konnte nicht starten. Bitte tippe deine Frage.", false, "chat-fehler");
    }
  }

  // stop(): letztes Ergebnis kommt noch ins Feld · abort(): sofort verwerfen (beim Senden und Schließen)
  function spracheStoppen(verwerfen = false) {
    if (erkennung) {
      if (verwerfen) { erkennung.onresult = null; erkennung.abort(); }
      else erkennung.stop();
    }
    if (verwerfen && sprachStatus) sprachStatus.textContent = "";
  }

  // ---------- Zeichenzähler ----------
  function zaehlerAnpassen() {
    zaehler.textContent = `${eingabe.value.length} / ${MAX_ZEICHEN}`;
  }
  eingabe.addEventListener("input", zaehlerAnpassen);
  zaehlerAnpassen();
})();

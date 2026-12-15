/* ==========================================================
   MyBike – Statistik (nur mit Einwilligung)
   - ALLE Ereignisse laufen über EINE Funktion: messeEreignis(name, daten)
   - Ohne „Akzeptieren“ im Banner wird nichts gesendet.
   - Gespeichert wird nur die Entscheidung ("ja"/"nein"), ohne Kennung.
   - Keine personenbezogenen Daten: keine E-Mail, keine Konto-ID, keine IP.
     Nur eine zufällige Sitzungs-ID, neu nach 30 Minuten ohne Aktivität.
   - Ereignisnamen wie bei Google Analytics.
   - dashboard.html und admin.html laden diese Datei NICHT (werden nicht gezählt).
   Braucht: db-client.js (db). Muss VOR shop.js geladen werden.
   ========================================================== */
const ENTSCHEIDUNG_SCHLUESSEL = "mybike-statistik";   // nur "ja" oder "nein"
const SITZUNG_SCHLUESSEL = "mybike-sitzung";          // { id, zuletzt } – erst nach Einwilligung
const SITZUNG_PAUSE_MS = 30 * 60 * 1000;               // 30 Minuten ohne Aktivität = neue Sitzung
const ERLAUBTE_EREIGNISSE = new Set([
  "page_view", "view_item", "add_to_cart", "remove_from_cart", "begin_checkout", "purchase",
]);

// Falls später ein A/B-Test läuft: <body data-ab-variante="b">. Zurzeit gibt es keinen.
const AB_VARIANTE = /^[a-z0-9_-]{1,20}$/.test(document.body.dataset.abVariante || "")
  ? document.body.dataset.abVariante : null;

function statistikEntscheidung() {
  try { return localStorage.getItem(ENTSCHEIDUNG_SCHLUESSEL); } catch { return null; }
}

function statistikErlaubt() {
  return statistikEntscheidung() === "ja";
}

// Zufällige Sitzungs-ID; nach 30 Minuten Pause wird eine neue erzeugt
function sitzungsId() {
  const jetzt = Date.now();
  let sitzung = null;
  try { sitzung = JSON.parse(localStorage.getItem(SITZUNG_SCHLUESSEL)); } catch { sitzung = null; }
  if (!sitzung || typeof sitzung.id !== "string" || !(jetzt - sitzung.zuletzt < SITZUNG_PAUSE_MS)) {
    sitzung = { id: crypto.randomUUID() };
  }
  sitzung.zuletzt = jetzt;
  try { localStorage.setItem(SITZUNG_SCHLUESSEL, JSON.stringify(sitzung)); } catch { /* privater Modus */ }
  return sitzung.id;
}

// DIE EINZIGE Stelle, an der Statistik gesendet wird.
// daten: { produkt, menge, wertCent } – alles optional
function messeEreignis(name, daten = {}) {
  if (!statistikErlaubt()) return;                 // ohne Einwilligung: nichts
  if (typeof db === "undefined" || !db) return;    // ohne Datenbank: nichts
  if (!ERLAUBTE_EREIGNISSE.has(name)) return;

  const seite = /^#[a-z0-9-]{1,40}$/.test(location.hash) ? location.hash : (document.body.dataset.startansicht ? "#" + document.body.dataset.startansicht : "#start");
  const zeile = {
    event_name: name,
    session_id: sitzungsId(),
    page: seite,
    product_id: /^[a-z0-9-]{1,40}$/.test(daten.produkt || "") ? daten.produkt : null,
    quantity: Number.isInteger(daten.menge) && daten.menge >= 1 && daten.menge <= 10 ? daten.menge : null,
    value_cents: Number.isInteger(daten.wertCent) && daten.wertCent >= 0 ? daten.wertCent : null,
    ab_variant: AB_VARIANTE,
  };

  // Senden ohne zu warten: Der Shop funktioniert auch, wenn das fehlschlägt
  db.from("events").insert(zeile).then(({ error }) => {
    if (error) console.warn("Statistik nicht gespeichert:", error.code || error.message);
  });
}


// ---------- Banner und „Datenschutz-Einstellungen“ ----------
(() => {
  const banner = document.getElementById("statistik-banner");
  const status = document.getElementById("statistik-status");
  if (!banner) return;

  function zeigeBanner() {
    const e = statistikEntscheidung();
    status.textContent = e === "ja" ? "Aktuell: Statistik erlaubt."
      : e === "nein" ? "Aktuell: Statistik abgelehnt." : "";
    status.hidden = !e;
    banner.hidden = false;
  }

  function entscheide(wert) {
    const vorher = statistikEntscheidung();
    try { localStorage.setItem(ENTSCHEIDUNG_SCHLUESSEL, wert); } catch { /* privater Modus */ }
    banner.hidden = true;
    if (wert === "nein") {
      try { localStorage.removeItem(SITZUNG_SCHLUESSEL); } catch { /* egal */ }
      zeigeMeldung("Statistik abgelehnt. Es werden keine Daten gesendet.");
    } else {
      zeigeMeldung("Danke! Statistik ist erlaubt.");
      if (vorher !== "ja") messeEreignis("page_view");   // aktuelle Seite zählen
    }
  }

  document.getElementById("statistik-ja").addEventListener("click", () => entscheide("ja"));
  document.getElementById("statistik-nein").addEventListener("click", () => entscheide("nein"));
  document.querySelectorAll("[data-statistik-einstellungen]").forEach((knopf) => {
    knopf.addEventListener("click", zeigeBanner);
  });

  if (!statistikEntscheidung()) zeigeBanner();
})();

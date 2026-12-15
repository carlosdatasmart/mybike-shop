/* ==========================================================
   MyBike – JavaScript (für ALLE Seiten: Startseite und Produktseiten)
   1. Hinweismeldung (wird auch von warenkorb.js und kurs.js genutzt)
   5. Filialsuche  6. Logo-Animation (Intro auf der Startseite)  7. Aufklappmenü (Handy/Tablet)
   Der Warenkorb steht in js/warenkorb.js.
   Wird mit "defer" geladen: läuft erst, wenn die Seite fertig ist.
   Jeder Teil prüft zuerst, ob es die passenden Elemente auf der
   aktuellen Seite gibt – so entstehen keine Fehler auf Seiten ohne Kurs.
   ========================================================== */

// 1. Kurze Meldung unten auf der Seite anzeigen (statt alert-Fenster)
const meldung = document.getElementById("meldung");
let meldungTimer;

function zeigeMeldung(text) {
  if (!meldung) return;
  meldung.textContent = text;
  meldung.classList.add("sichtbar");
  clearTimeout(meldungTimer);
  meldungTimer = setTimeout(() => meldung.classList.remove("sichtbar"), 3000);
}

// 2. Warenkorb-Buttons: siehe js/warenkorb.js

// 3. Kursplätze und Anmeldung: siehe js/kurs.js

// 4. Schneefall: jetzt reines CSS (css/style.css, Abschnitt 7i)

// 5. Filialsuche: Liste nach Stadt, Bundesland oder PLZ filtern (nur auf der Startseite)
const filialsuche = document.getElementById("filialsuche");

if (filialsuche) {
  const regionen = document.querySelectorAll(".region");
  const trefferText = document.getElementById("filialen-treffer");
  const keineTreffer = document.getElementById("filialen-keine");

  filialsuche.addEventListener("input", () => {
    const suchwort = filialsuche.value.trim().toLowerCase();
    let treffer = 0;

    regionen.forEach((region) => {
      let trefferInRegion = 0;
      region.querySelectorAll(".filiale").forEach((filiale) => {
        const passt = filiale.dataset.suche.includes(suchwort);
        filiale.hidden = !passt;
        if (passt) trefferInRegion++;
      });
      region.hidden = trefferInRegion === 0;
      // Bei einer Suche passende Bundesländer aufklappen, ohne Suche alle zuklappen
      region.open = suchwort !== "" && trefferInRegion > 0;
      treffer += trefferInRegion;
    });

    trefferText.textContent = `${treffer} ${treffer === 1 ? "Filiale" : "Filialen"}`;
    keineTreffer.hidden = treffer > 0;
  });
}

// 6. Logo-Animation: jetzt reines CSS (css/style.css, Abschnitt 7f)

// 7. Aufklappmenü auf Handy und Tablet (☰-Knopf neben dem Warenkorb)
const menueKnopf = document.querySelector(".menue-knopf");
const hauptmenue = document.getElementById("hauptmenue");

if (menueKnopf && hauptmenue) {
  function setzeMenue(offen) {
    hauptmenue.classList.toggle("offen", offen);
    menueKnopf.setAttribute("aria-expanded", String(offen));
    menueKnopf.setAttribute("aria-label", offen ? "Menü schließen" : "Menü öffnen");
  }

  menueKnopf.addEventListener("click", () => {
    setzeMenue(!hauptmenue.classList.contains("offen"));
  });

  // Nach einem Klick auf einen Menüpunkt das Menü wieder schließen
  hauptmenue.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setzeMenue(false));
  });

  // Esc-Taste schließt das Menü und setzt den Fokus zurück auf den Knopf
  document.addEventListener("keydown", (ereignis) => {
    if (ereignis.key === "Escape" && hauptmenue.classList.contains("offen")) {
      setzeMenue(false);
      menueKnopf.focus();
    }
  });

  // Wird das Fenster breit (Desktop), ist das Menü ohnehin sichtbar → Zustand zurücksetzen
  window.matchMedia("(min-width: 1101px)").addEventListener("change", () => setzeMenue(false));
}

/* ==========================================================
   MyBike – Warenkorb (localStorage)
   1. Produktkatalog (Preise in Cent)
   2. Euro-Formatierung
   3. Speichern und Laden (localStorage)
   4. Warenkorb-Funktionen (hinzufügen, ändern, entfernen …)
   5. Zähler im Kopfbereich
   6. Buttons „In den Warenkorb“ verbinden
   7. Warenkorb-Seite (warenkorb.html) anzeigen
   8. Kasse / Zahlungsseite (kasse.html) mit Demo-Bestellung

   Wichtig: Alle Beträge sind GANZE ZAHLEN in Cent (8990 = 89,90 €).
   Mit Kommazahlen rechnet JavaScript ungenau (0.1 + 0.2 = 0.30000000000000004).
   Erst bei der Anzeige wird in Euro umgewandelt.
   ========================================================== */

// ---------- 1. Produktkatalog: die EINZIGE Quelle für Namen und Preise ----------
// Produktfotos liegen im Projekt (bilder/). Name und Preis hier sind der Rückfall:
// js/datenbank.js überschreibt sie mit den Werten aus der Datenbank.

const KATALOG = {
  schaltwerk: {
    name: "Ventaro Trail X12 Schaltwerk", preisCent: 8990, seite: "#produkt-schaltwerk",
    bild: document.querySelector("#produkt-schaltwerk .detail-bild img").src,
  },
  kurbel: {
    name: "Ventaro Strada R50 Kurbelgarnitur", preisCent: 13900, seite: "#produkt-kurbel",
    bild: document.querySelector("#produkt-kurbel .detail-bild img").src,
  },
  reifen: {
    name: "Asfaltia Veloce 2 Rennradreifen", preisCent: 2995, seite: "#produkt-reifen",
    bild: document.querySelector("#produkt-reifen .detail-bild img").src,
  },
  sattel: {
    name: "Sellwood S17 Ledersattel", preisCent: 11900, seite: "#produkt-sattel",
    bild: document.querySelector("#produkt-sattel .detail-bild img").src,
  },
  kassette: {
    name: "Kassette & Kette – Verschleiß-Set", preisCent: 4990, seite: "#produkt-kassette",
    bild: document.querySelector("#produkt-kassette .detail-bild img").src,
  },
};

const SPEICHER_SCHLUESSEL = "mybike-warenkorb";
const KASSE_URL = "#kasse";        // Zahlungsseite
const MAX_MENGE = 10;                    // höchstens 10 Stück pro Produkt
const VERSAND_CENT = 490;                // Versand: 4,90 €
const VERSANDFREI_AB_CENT = 5000;        // ab 50,00 € versandkostenfrei


// ---------- 2. Euro-Formatierung ----------
const euroFormat = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

function formatEuro(cent) {
  return euroFormat.format(cent / 100);  // 8990 → "89,90 €"
}


// ---------- 3. Speichern und Laden ----------
// Gespeichert wird eine Liste: [{ id, name, preisCent, menge }, …]
function laden() {
  try {
    const text = localStorage.getItem(SPEICHER_SCHLUESSEL);
    const daten = text ? JSON.parse(text) : [];
    if (!Array.isArray(daten)) return [];

    // Gespeicherte Daten prüfen: unbekannte Produkte und ungültige Mengen aussortieren,
    // Name und Preis immer frisch aus dem Katalog nehmen.
    return daten
      .filter((eintrag) => KATALOG[eintrag.id] && Number.isInteger(eintrag.menge) && eintrag.menge > 0)
      .map((eintrag) => ({
        id: eintrag.id,
        name: KATALOG[eintrag.id].name,
        preisCent: KATALOG[eintrag.id].preisCent,
        menge: Math.min(eintrag.menge, MAX_MENGE),
      }));
  } catch (fehler) {
    // z. B. kaputte Daten oder localStorage im privaten Modus gesperrt
    console.warn("Warenkorb konnte nicht geladen werden:", fehler);
    return [];
  }
}

function speichern(warenkorb) {
  try {
    localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(warenkorb));
  } catch (fehler) {
    console.warn("Warenkorb konnte nicht gespeichert werden:", fehler);
  }
  aktualisiereZaehler();
}


// ---------- 4. Warenkorb-Funktionen ----------
function hinzufuegen(id, menge = 1) {
  const warenkorb = laden();
  const eintrag = warenkorb.find((e) => e.id === id);
  let hinzugefuegt = menge;

  if (eintrag) {
    const neu = Math.min(eintrag.menge + menge, MAX_MENGE);
    hinzugefuegt = neu - eintrag.menge;
    eintrag.menge = neu;
  } else {
    const produkt = KATALOG[id];
    warenkorb.push({ id, name: produkt.name, preisCent: produkt.preisCent, menge: Math.min(menge, MAX_MENGE) });
  }

  speichern(warenkorb);
  if (hinzugefuegt > 0) {
    messeEreignis("add_to_cart", { produkt: id, menge: hinzugefuegt, wertCent: KATALOG[id].preisCent * hinzugefuegt });
  }
  return hinzugefuegt;   // wie viele Stück tatsächlich dazugekommen sind
}

function mengeAendern(id, neueMenge) {
  const warenkorb = laden();
  const eintrag = warenkorb.find((e) => e.id === id);
  if (!eintrag) return;
  const vorher = eintrag.menge;
  eintrag.menge = Math.max(1, Math.min(neueMenge, MAX_MENGE));
  speichern(warenkorb);
  const unterschied = eintrag.menge - vorher;
  if (unterschied !== 0) {
    const menge = Math.abs(unterschied);
    messeEreignis(unterschied > 0 ? "add_to_cart" : "remove_from_cart",
      { produkt: id, menge, wertCent: eintrag.preisCent * menge });
  }
}

function entfernen(id) {
  const warenkorb = laden();
  const eintrag = warenkorb.find((e) => e.id === id);
  speichern(warenkorb.filter((e) => e.id !== id));
  if (eintrag) {
    messeEreignis("remove_from_cart",
      { produkt: id, menge: Math.min(eintrag.menge, MAX_MENGE), wertCent: eintrag.preisCent * eintrag.menge });
  }
}

function leeren() {
  speichern([]);
}

function anzahlGesamt(warenkorb = laden()) {
  return warenkorb.reduce((summe, e) => summe + e.menge, 0);
}

function zwischensumme(warenkorb = laden()) {
  return warenkorb.reduce((summe, e) => summe + e.preisCent * e.menge, 0);
}

function versand(zwischensummeCent) {
  if (zwischensummeCent === 0 || zwischensummeCent >= VERSANDFREI_AB_CENT) return 0;
  return VERSAND_CENT;
}

// ---------- Rabatt aus dem Glücksrad ----------
// Gespeichert unter "mybike-gluecksrad": { prozent: 20, code: "WEIHNACHT20", eingeloest: false }
const RABATT_SCHLUESSEL = "mybike-gluecksrad";
const ERLAUBTE_RABATTE = [10, 20, 50];

function ladeRabatt() {
  try {
    const daten = JSON.parse(localStorage.getItem(RABATT_SCHLUESSEL));
    if (daten && ERLAUBTE_RABATTE.includes(daten.prozent)) return daten;
  } catch (fehler) { /* kaputte Daten → kein Rabatt */ }
  return null;
}

function speichereRabatt(daten) {
  try {
    if (daten) localStorage.setItem(RABATT_SCHLUESSEL, JSON.stringify(daten));
    else localStorage.removeItem(RABATT_SCHLUESSEL);
  } catch (fehler) {
    console.warn("Rabatt konnte nicht gespeichert werden:", fehler);
  }
}

function aktiverRabatt() {
  const rabatt = ladeRabatt();
  return rabatt && !rabatt.eingeloest ? rabatt : null;
}

// Alle Beträge einer Bestellung auf einen Blick (alles in Cent).
// Reihenfolge: Zwischensumme − Rabatt = Warenwert → Versand richtet sich nach dem Warenwert.
function berechne(warenkorb = laden()) {
  const zwischen = zwischensumme(warenkorb);
  const rabatt = aktiverRabatt();
  const rabattCent = rabatt ? Math.round((zwischen * rabatt.prozent) / 100) : 0;
  const warenwert = zwischen - rabattCent;
  const versandCent = versand(warenwert);
  return { zwischen, rabatt, rabattCent, warenwert, versandCent, gesamt: warenwert + versandCent };
}

// Zeilen für die Summen-Tabelle (<dl>) in Warenkorb und Kasse
function fuelleSummen(dl, warenkorb) {
  const b = berechne(warenkorb);
  const zeilen = [[`Zwischensumme (${anzahlGesamt(warenkorb)} Artikel)`, formatEuro(b.zwischen)]];
  if (b.rabatt) {
    zeilen.push([`Glücksrad-Rabatt ${b.rabatt.prozent} % (${b.rabatt.code})`, "−" + formatEuro(b.rabattCent), "rabatt"]);
  }
  zeilen.push(["Versand", b.versandCent === 0 ? "kostenlos" : formatEuro(b.versandCent)]);
  zeilen.push(["Gesamtsumme", formatEuro(b.gesamt), "gesamt"]);
  dl.replaceChildren();
  zeilen.forEach(([titel, wert, klasse]) => dl.append(element("dt", klasse, titel), element("dd", klasse, wert)));
  return b;
}


// ---------- 5. Zähler im Kopfbereich ----------
function aktualisiereZaehler() {
  const anzahl = anzahlGesamt();
  document.querySelectorAll(".warenkorb-zaehler").forEach((zaehler) => {
    zaehler.textContent = anzahl;
    zaehler.hidden = anzahl === 0;
  });
  document.querySelectorAll(".warenkorb-link").forEach((link) => {
    link.setAttribute("aria-label", `Warenkorb: ${anzahl} Artikel`);
  });
}

// Änderungen aus anderen Tabs übernehmen (das storage-Ereignis feuert nur in ANDEREN Tabs)
window.addEventListener("storage", (ereignis) => {
  if (ereignis.key === SPEICHER_SCHLUESSEL) {
    aktualisiereZaehler();
    zeigeWarenkorbSeite();
    zeigeKasse();
  }
});


// ---------- 6. Buttons „In den Warenkorb“ und Preisanzeigen ----------
// Preise auf allen Seiten aus dem Katalog anzeigen (so stimmen sie immer überein)
document.querySelectorAll("[data-preis]").forEach((element) => {
  const produkt = KATALOG[element.dataset.preis];
  if (produkt) element.textContent = formatEuro(produkt.preisCent);
});

document.querySelectorAll("[data-warenkorb]").forEach((button) => {
  button.addEventListener("click", () => {
    const id = button.dataset.warenkorb;
    if (!KATALOG[id]) return;

    let menge = 1;
    if (button.dataset.menge) {
      const feld = document.querySelector(button.dataset.menge);
      menge = parseInt(feld.value, 10);
      if (Number.isNaN(menge) || menge < 1 || menge > MAX_MENGE) {
        zeigeMeldung(`Bitte eine Menge zwischen 1 und ${MAX_MENGE} wählen.`);
        feld.focus();
        return;
      }
    }

    hinzufuegen(id, menge);

    // Direkt weiter zur Zahlungsseite (gleiches Fenster)
    window.location.href = KASSE_URL;
  });
});


// ---------- 7. Warenkorb-Seite ----------
// Hilfsfunktion: Element mit Klasse und Text erzeugen (textContent schützt vor HTML-Einschleusung)
function element(tag, klasse, text) {
  const el = document.createElement(tag);
  if (klasse) el.className = klasse;
  if (text !== undefined) el.textContent = text;
  return el;
}

function zeigeWarenkorbSeite() {
  const bereich = document.getElementById("warenkorb-inhalt");
  if (!bereich) return;                       // nur auf warenkorb.html

  const warenkorb = laden();
  bereich.replaceChildren();

  // Leerer Warenkorb
  if (warenkorb.length === 0) {
    const leer = element("div", "warenkorb-leer");
    leer.append(
      element("p", "leer-titel", "Dein Warenkorb ist leer."),
      element("p", null, "Stöbere in unseren Produkten und finde das passende Geschenk."),
    );
    const link = element("a", "button", "Zu den Produkten");
    link.href = "#produkte";
    leer.append(link);
    bereich.append(leer);
    return;
  }

  // Liste der Artikel
  const liste = element("ul", "warenkorb-liste");
  warenkorb.forEach((eintrag) => {
    const produkt = KATALOG[eintrag.id];
    const zeile = element("li", "warenkorb-zeile");

    const bildLink = element("a", "wk-bild");
    bildLink.href = produkt.seite;
    const bild = element("img");
    bild.src = produkt.bild;
    bild.alt = eintrag.name;
    bild.loading = "lazy";
    bildLink.append(bild);

    const info = element("div", "wk-info");
    const name = element("a", "wk-name", eintrag.name);
    name.href = produkt.seite;
    info.append(name, element("p", "wk-einzelpreis", `Einzelpreis: ${formatEuro(eintrag.preisCent)}`));

    // Menge: − [Zahl] +
    const menge = element("div", "wk-menge");
    const minus = element("button", "menge-btn", "−");
    minus.type = "button";
    minus.setAttribute("aria-label", `Menge von ${eintrag.name} verringern`);
    minus.disabled = eintrag.menge <= 1;
    minus.addEventListener("click", () => { mengeAendern(eintrag.id, eintrag.menge - 1); zeigeWarenkorbSeite(); });

    const zahl = element("span", "menge-zahl", eintrag.menge);
    zahl.setAttribute("aria-live", "polite");

    const plus = element("button", "menge-btn", "+");
    plus.type = "button";
    plus.setAttribute("aria-label", `Menge von ${eintrag.name} erhöhen`);
    plus.disabled = eintrag.menge >= MAX_MENGE;
    plus.addEventListener("click", () => { mengeAendern(eintrag.id, eintrag.menge + 1); zeigeWarenkorbSeite(); });
    menge.append(minus, zahl, plus);

    const summe = element("p", "wk-summe", formatEuro(eintrag.preisCent * eintrag.menge));

    const weg = element("button", "wk-entfernen", "Entfernen");
    weg.type = "button";
    weg.setAttribute("aria-label", `${eintrag.name} entfernen`);
    weg.addEventListener("click", () => {
      entfernen(eintrag.id);
      zeigeMeldung(`${eintrag.name} wurde entfernt.`);
      zeigeWarenkorbSeite();
    });

    zeile.append(bildLink, info, menge, summe, weg);
    liste.append(zeile);
  });

  // Übersicht: Zwischensumme, ggf. Rabatt, Versand, Gesamt
  const uebersicht = element("aside", "warenkorb-uebersicht");
  uebersicht.append(element("h2", null, "Übersicht"));

  const tabelle = element("dl", "summen");
  const b = fuelleSummen(tabelle, warenkorb);
  uebersicht.append(tabelle);

  uebersicht.append(element("p", "hinweis-klein", "inkl. MwSt."));
  if (b.versandCent > 0) {
    uebersicht.append(element("p", "versand-hinweis",
      `Noch ${formatEuro(VERSANDFREI_AB_CENT - b.warenwert)} bis zum kostenlosen Versand.`));
  }

  const zurKasse = element("a", "button bestellen", "Weiter zur Kasse");
  zurKasse.href = KASSE_URL;
  uebersicht.append(zurKasse);

  const raster = element("div", "warenkorb-raster");
  raster.append(liste, uebersicht);
  bereich.append(raster);
}


// ---------- 8. Kasse / Zahlungsseite ----------
// Hinweistexte je Zahlungsart. Es gibt bewusst KEINE Eingabefelder für Karten- oder Zugangsdaten.
const ZAHLART_HINWEISE = {
  paypal: () => "Nach dem Absenden würdest du in einem echten Shop zu PayPal weitergeleitet und dort die Zahlung bestätigen. In dieser Demo passiert das nicht.",
  kreditkarte: () => "In einem echten Shop gibst du deine Kartendaten im gesicherten Formular des Zahlungsanbieters ein – nie direkt beim Händler. Diese Demo fragt bewusst keine Kartendaten ab.",
  klarna: () => "Du erhältst die Rechnung per E-Mail und bezahlst innerhalb von 30 Tagen. In einem echten Shop prüft Klarna dabei deine Angaben. In dieser Demo passiert das nicht.",
  sofort: () => "Du würdest zu deinem Online-Banking weitergeleitet und gibst die Überweisung dort frei. In dieser Demo passiert das nicht.",
  payback: (gesamtCent) => `Mit dieser Bestellung würdest du ${paybackPunkte(gesamtCent)} PAYBACK-Punkte sammeln (Beispielrechnung: 1 Punkt pro 2 €). In dieser Demo werden keine Punkte gutgeschrieben.`,
};

function paybackPunkte(gesamtCent) {
  return Math.floor(gesamtCent / 200);   // 1 Punkt pro volle 2 € (200 Cent)
}

function gesamtsumme(warenkorb = laden()) {
  return berechne(warenkorb).gesamt;
}

function zeigeKasse() {
  const formular = document.getElementById("kasse-formular");
  if (!formular) return;                       // nur auf kasse.html

  const warenkorb = laden();
  const leer = document.getElementById("kasse-leer");
  const bestaetigung = document.getElementById("kasse-bestaetigung");

  // Nach einer Bestellung: Bestätigung stehen lassen, solange der Warenkorb leer ist.
  // Liegt wieder etwas im Warenkorb, beginnt die Kasse von vorn.
  if (!bestaetigung.hidden) {
    if (warenkorb.length === 0) return;
    bestaetigung.hidden = true;
    setzeSchritt(1);
    document.querySelectorAll('input[name="zahlungsart"]').forEach((r) => { r.checked = false; });
  }
  zeigeUntenLink(true);

  leer.hidden = warenkorb.length > 0;
  formular.hidden = warenkorb.length === 0;
  if (warenkorb.length === 0) return;

  // Artikel
  const liste = document.getElementById("kasse-artikel");
  liste.replaceChildren();
  warenkorb.forEach((e) => {
    const zeile = element("li");
    zeile.append(element("span", null, `${e.menge} × ${e.name}`),
                 element("span", "betrag", formatEuro(e.preisCent * e.menge)));
    liste.append(zeile);
  });

  // Summen (inkl. Glücksrad-Rabatt)
  fuelleSummen(document.getElementById("kasse-summen"), warenkorb);
  messeEreignis("begin_checkout", { wertCent: gesamtsumme(warenkorb) });

  aktualisiereZahlart();
}

// Gewählte Zahlungsart: Hinweis anzeigen und Button freischalten
function aktualisiereZahlart() {
  const gewaehlt = document.querySelector('input[name="zahlungsart"]:checked');
  const hinweis = document.getElementById("zahlart-hinweis");
  const button = document.getElementById("kasse-absenden");
  const status = document.getElementById("kasse-status");
  if (!hinweis) return;

  if (!gewaehlt) {
    hinweis.hidden = true;
    button.disabled = true;
    status.textContent = "Bitte wähle zuerst eine Zahlungsart.";
    return;
  }
  hinweis.textContent = ZAHLART_HINWEISE[gewaehlt.value](gesamtsumme());
  hinweis.hidden = false;
  button.disabled = false;
  status.textContent = `Gewählt: ${gewaehlt.dataset.titel}`;
}

document.querySelectorAll('input[name="zahlungsart"]').forEach((radio) => {
  radio.addEventListener("change", aktualisiereZahlart);
});

// Demo-Bestellung absenden: Warenkorb leeren und Bestätigung zeigen
const kasseFormular = document.getElementById("kasse-formular");
if (kasseFormular) {
  kasseFormular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();               // Formular wird NICHT an einen Server gesendet
    const gewaehlt = document.querySelector('input[name="zahlungsart"]:checked');
    const warenkorb = laden();
    if (!gewaehlt || warenkorb.length === 0) return;
    demoBestellung(warenkorb, gewaehlt);
  });
}

// Schrittanzeige: alle Schritte vor „aktiv“ sind erledigt (0 = Warenkorb, 1 = Zahlung, 2 = Bestätigung)
function setzeSchritt(aktiv) {
  document.querySelectorAll(".schritte li").forEach((li, i) => {
    li.classList.toggle("erledigt", i < aktiv);
    li.classList.toggle("aktiv", i === aktiv);
    if (i === aktiv) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  });
}

function zeigeUntenLink(sichtbar) {
  const link = document.querySelector(".kasseseite .zurueck");
  if (link) link.hidden = !sichtbar;
}

function demoBestellung(warenkorb, zahlart) {
  const b = berechne(warenkorb);              // Beträge VOR dem Leeren berechnen
  const gesamt = b.gesamt;
  const nummer = "DEMO-" + Date.now().toString().slice(-6);

  messeEreignis("purchase", { wertCent: gesamt });   // nur der Betrag, keine Bestelldaten
  leeren();   // Warenkorb im localStorage löschen

  // Glücksrad-Rabatt gilt nur einmal: als eingelöst markieren
  if (b.rabatt) speichereRabatt({ ...b.rabatt, eingeloest: true });

  document.getElementById("kasse-formular").hidden = true;
  document.getElementById("kasse-leer").hidden = true;

  setzeSchritt(2);          // Schritt 3 „Bestätigung“ aktiv
  zeigeUntenLink(false);    // „Weiter einkaufen“ steht schon in der Bestätigung

  const box = document.getElementById("kasse-bestaetigung");
  box.className = "bestaetigung";
  box.setAttribute("role", "status");
  box.replaceChildren(
    element("p", "bestaetigung-symbol", "✓"),
    element("h2", null, "Vielen Dank für deine Bestellung!"),
    element("p", null, `Bestellnummer: ${nummer}`),
    element("p", null, `Zahlungsart: ${zahlart.dataset.titel}`),
  );

  const liste = element("ul", "bestaetigung-liste");
  warenkorb.forEach((e) => {
    liste.append(element("li", null, `${e.menge} × ${e.name} – ${formatEuro(e.preisCent * e.menge)}`));
  });
  box.append(liste);
  if (b.rabatt) {
    box.append(element("p", null, `Glücksrad-Rabatt ${b.rabatt.prozent} %: −${formatEuro(b.rabattCent)}`));
  }
  box.append(element("p", "bestaetigung-summe", `Gesamtsumme: ${formatEuro(gesamt)}`));
  if (zahlart.value === "payback") {
    box.append(element("p", null, `Beispiel: ${paybackPunkte(gesamt)} PAYBACK-Punkte (in der Demo nicht gutgeschrieben)`));
  }
  box.append(element("p", "hinweis-klein",
    "Dies war eine Demo-Bestellung. Es wurde nichts gekauft, nichts bezahlt und keine Bestelldaten wurden übertragen."));

  const weiter = element("a", "button", "Weiter einkaufen");
  weiter.href = "#produkte";
  box.append(weiter);

  box.hidden = false;
  window.scrollTo(0, 0);
}


// ---------- Start ----------
aktualisiereZaehler();
zeigeWarenkorbSeite();
zeigeKasse();

/* ==========================================================
   MyBike – Glücksrad (nur auf der Startseite)
   - 7 Felder: 1 × 50 %, 3 × 20 %, 3 × 10 % (Reihenfolge steht in data-felder)
   - Jeder Besucher darf EINMAL drehen (gespeichert im localStorage)
   - Der Rabatt wird in Warenkorb und Kasse automatisch abgezogen (js/warenkorb.js)
   Benötigt: js/warenkorb.js (ladeRabatt, speichereRabatt) und js/app.js (zeigeMeldung)
   ========================================================== */

const gluecksrad = document.getElementById("gluecksrad");

if (gluecksrad) {
  const rad = document.getElementById("rad");
  const knopf = document.getElementById("rad-button");
  const ergebnis = document.getElementById("rad-ergebnis");
  const reset = document.getElementById("rad-reset");

  const felder = gluecksrad.dataset.felder.split(",").map(Number);   // z. B. [50, 10, 20, …]
  const feldWinkel = 360 / felder.length;                            // 7 Felder → je ca. 51,4°
  const DREHDAUER = 4500;                                            // wie in style.css (4.5s)
  let dreht = false;

  // Rad so drehen, dass die Mitte von Feld „index“ unter dem Zeiger (oben) steht
  function winkelFuer(index, umdrehungen = 0, versatz = 0) {
    const feldMitte = index * feldWinkel + feldWinkel / 2 + versatz;
    return umdrehungen * 360 + ((360 - feldMitte) % 360 + 360) % 360;
  }

  function zeigeErgebnis(rabatt) {
    ergebnis.replaceChildren();
    if (rabatt.eingeloest) {
      ergebnis.append(`Dein Glücksrad-Rabatt von ${rabatt.prozent} % wurde bereits eingelöst. Danke für deinen Einkauf!`);
    } else {
      const stark = document.createElement("strong");
      stark.textContent = `${rabatt.prozent} % Rabatt`;
      const code = document.createElement("span");
      code.className = "code";
      code.textContent = rabatt.code;
      ergebnis.append("🎉 Glückwunsch! Du hast ", stark, " gewonnen.", document.createElement("br"),
        "Code ", code, " wird im Warenkorb automatisch abgezogen.");
    }
    knopf.disabled = true;
    knopf.textContent = "Bereits gedreht";
    reset.hidden = false;
  }

  // Beim Laden: Wurde schon gedreht? Dann Rad aufs gewonnene Feld stellen (ohne Animation).
  const gespeichert = ladeRabatt();
  if (gespeichert) {
    const index = Number.isInteger(gespeichert.feld) ? gespeichert.feld : felder.indexOf(gespeichert.prozent);
    rad.style.transition = "none";
    rad.style.transform = `rotate(${winkelFuer(index)}deg)`;
    zeigeErgebnis(gespeichert);
  }

  knopf.addEventListener("click", () => {
    if (dreht || ladeRabatt()) return;          // nur einmal drehen
    dreht = true;
    knopf.disabled = true;
    knopf.textContent = "Das Rad dreht sich …";
    ergebnis.textContent = "Viel Glück!";

    // Zufälliges Feld wählen – jedes Feld hat die gleiche Chance (50 %: 1 von 7)
    const index = Math.floor(Math.random() * felder.length);
    const prozent = felder[index];
    // Kleiner Zufallsversatz innerhalb des Feldes, damit es natürlicher aussieht
    const versatz = (Math.random() - 0.5) * feldWinkel * 0.6;

    rad.style.transition = "";                  // Übergang aus style.css verwenden
    rad.getBoundingClientRect();                // Browser zwingen, das zuerst anzuwenden
    rad.style.transform = `rotate(${winkelFuer(index, 6, versatz)}deg)`;  // 6 Umdrehungen + Ziel

    // Nach der Drehung: Ergebnis speichern und anzeigen
    setTimeout(() => {
      const rabatt = { prozent, code: `WEIHNACHT${prozent}`, feld: index, eingeloest: false };
      speichereRabatt(rabatt);
      zeigeErgebnis(rabatt);
      zeigeMeldung(`Glückwunsch! ${prozent} % Rabatt – wird im Warenkorb abgezogen.`);
      dreht = false;
    }, DREHDAUER + 150);
  });

  // Nur für die Demo / Präsentation: Glücksrad zurücksetzen und erneut drehen
  reset.addEventListener("click", () => {
    speichereRabatt(null);
    rad.style.transition = "none";
    rad.style.transform = "rotate(0deg)";
    knopf.disabled = false;
    knopf.textContent = "Jetzt drehen";
    ergebnis.textContent = "Gewinne bis zu 50 % Rabatt auf deinen Einkauf.";
    reset.hidden = true;
  });
}

/* ==========================================================
   MyBike – Workshop-Anmeldung (nur auf der Startseite)
   1. Freie Plätze (im localStorage gespeichert)
   2. Formular als Dialog öffnen und schließen
   3. Zahlungsart wählen (gleiche Hinweise wie an der Kasse)
   4. Absenden: prüfen, Bestätigung zeigen, Platz abziehen

   Datenschutz: Die eingegebenen Namen und E-Mails werden NICHT gespeichert
   und NICHT gesendet. Gespeichert wird nur die Zahl der freien Plätze.
   Benötigt: js/app.js (zeigeMeldung), js/warenkorb.js (ZAHLART_HINWEISE, formatEuro)
   ========================================================== */

const kursDialog = document.getElementById("kurs-dialog");

if (kursDialog) {
  const PLAETZE_SCHLUESSEL = "mybike-kursplaetze";
  const PLAETZE_START = 5;
  const KURSPREIS_CENT = 24900;            // 249,00 €

  const platzButton = document.getElementById("platzButton");
  const platzAnzeige = document.getElementById("freiePlaetze");
  const plaetzeReset = document.getElementById("plaetze-reset");
  const formular = document.getElementById("kurs-formular");
  const bestaetigung = document.getElementById("kurs-bestaetigung");
  const zahlartHinweis = document.getElementById("kurs-zahlart-hinweis");

  // ---------- 1. Freie Plätze ----------
  function ladePlaetze() {
    try {
      const wert = parseInt(localStorage.getItem(PLAETZE_SCHLUESSEL), 10);
      if (Number.isInteger(wert) && wert >= 0 && wert <= PLAETZE_START) return wert;
    } catch (fehler) { /* localStorage nicht verfügbar */ }
    return PLAETZE_START;
  }

  function speicherePlaetze(anzahl) {
    try { localStorage.setItem(PLAETZE_SCHLUESSEL, String(anzahl)); } catch (fehler) { /* egal */ }
    zeigePlaetze();
  }

  function zeigePlaetze() {
    const frei = ladePlaetze();
    platzAnzeige.textContent = frei;
    const ausgebucht = frei === 0;
    platzButton.disabled = ausgebucht;
    platzButton.textContent = ausgebucht ? "Ausgebucht" : "Jetzt Platz sichern";
    plaetzeReset.hidden = frei === PLAETZE_START;   // Demo-Link erst nach der ersten Buchung
  }

  // ---------- 2. Dialog öffnen und schließen ----------
  function oeffneFormular() {
    if (ladePlaetze() === 0) return;
    formular.reset();
    formular.hidden = false;
    bestaetigung.hidden = true;
    zahlartHinweis.hidden = true;
    kursDialog.showModal();                    // <dialog>: Seite dahinter ist gesperrt, Esc schließt
    document.getElementById("kurs-termin").focus();
  }

  function schliesseFormular() {
    kursDialog.close();
  }

  platzButton.addEventListener("click", oeffneFormular);
  document.getElementById("kurs-schliessen").addEventListener("click", schliesseFormular);
  document.getElementById("kurs-abbrechen").addEventListener("click", schliesseFormular);
  // Klick auf den dunklen Hintergrund außerhalb des Fensters schließt ebenfalls
  kursDialog.addEventListener("click", (ereignis) => {
    if (ereignis.target === kursDialog) schliesseFormular();
  });

  // ---------- 3. Zahlungsart: Hinweis wie an der Kasse ----------
  formular.querySelectorAll('input[name="kurs-zahlungsart"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      zahlartHinweis.textContent = ZAHLART_HINWEISE[radio.value](KURSPREIS_CENT);
      zahlartHinweis.hidden = false;
    });
  });

  // ---------- 4. Absenden ----------
  formular.addEventListener("submit", (ereignis) => {
    ereignis.preventDefault();                 // nichts wird gesendet

    // Pflichtfelder prüfen: der Browser zeigt die Hinweise direkt am Feld an
    if (!formular.reportValidity()) return;

    const daten = new FormData(formular);
    const terminFeld = document.getElementById("kurs-termin");
    const termin = terminFeld.options[terminFeld.selectedIndex].text;
    const zahlart = formular.querySelector('input[name="kurs-zahlungsart"]:checked');
    const vorname = daten.get("vorname").trim();
    const nummer = "KURS-" + Date.now().toString().slice(-6);

    // Einen Platz abziehen (nur die Zahl wird gespeichert)
    speicherePlaetze(Math.max(0, ladePlaetze() - 1));

    // Bestätigung anzeigen (textContent: Eingaben werden nie als HTML ausgeführt)
    const neu = (tag, klasse, text) => {
      const el = document.createElement(tag);
      if (klasse) el.className = klasse;
      el.textContent = text;
      return el;
    };
    const weiter = neu("button", "button", "Fenster schließen");
    weiter.type = "button";
    weiter.addEventListener("click", schliesseFormular);

    bestaetigung.replaceChildren(
      neu("p", "bestaetigung-symbol", "✓"),
      neu("h2", null, `Danke, ${vorname}! Dein Platz ist reserviert.`),
      neu("p", null, `Buchungsnummer: ${nummer}`),
      neu("p", null, `Termin: ${termin}`),
      neu("p", null, `Zahlungsart: ${zahlart.dataset.titel}`),
      neu("p", "bestaetigung-summe", `Kursgebühr: ${formatEuro(KURSPREIS_CENT)}`),
      neu("p", "hinweis-klein", "Dies war eine Demo-Anmeldung. Es wurde nichts bezahlt, und deine Angaben wurden weder gespeichert noch gesendet."),
      weiter,
    );

    formular.reset();                          // eingegebene Daten sofort wieder löschen
    formular.hidden = true;
    bestaetigung.hidden = false;
    kursDialog.scrollTop = 0;
    weiter.focus();
    zeigeMeldung(`Platz für ${termin} reserviert (Demo).`);
  });

  // Nur für die Demo / Präsentation: Plätze wieder auf 5 setzen
  plaetzeReset.addEventListener("click", () => speicherePlaetze(PLAETZE_START));

  zeigePlaetze();
}

// ==========================================================
// ANSICHTEN UMSCHALTEN (Startseite ↔ Produktseiten ↔ Warenkorb)
//    Die Adresse hinter dem # bestimmt, was angezeigt wird:
//    #produkt-sattel → Produktseite „Sattel“, #warenkorb → Warenkorb, #kasse → Kasse,
//    alles andere → Startseite.
//    So funktionieren Links, Lesezeichen und der Zurück-Button des Browsers.
const ansichten = document.querySelectorAll(".ansicht");
const startseite = document.getElementById("startseite");
const startTitel = document.body.dataset.starttitel || document.title;   // erzeugte Seiten (SEO) merken den Titel der Startseite
// Erzeugte Seiten (produkt-*.html, faq.html) zeigen ohne #-Adresse ihre eigene Ansicht
const startAnsicht = document.body.dataset.startansicht || "";

// Scroll-Position selbst steuern (sonst stellt der Zurück-Button eine alte Position wieder her)
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

function zeigeAnsicht() {
  const ziel = location.hash.slice(1) || startAnsicht;
  const element = ziel ? document.getElementById(ziel) : null;
  // Eine „Unterseite“ ist jede Ansicht außer der Startseite (Produkte und Warenkorb)
  const istUnterseite = element && element.classList.contains("ansicht") && element !== startseite;

  ansichten.forEach((a) => { a.hidden = true; });
  aktualisiereZaehler();   // Zähler bei jedem Wechsel frisch aus dem localStorage

  if (istUnterseite) {
    element.hidden = false;
    if (ziel === "warenkorb") zeigeWarenkorbSeite();   // Inhalt immer frisch aus dem localStorage
    if (ziel === "kasse") zeigeKasse();
    document.title = element.dataset.titel;
    window.scrollTo(0, 0);
    // Manche Browser springen danach noch zum #-Ziel: im nächsten Bild erneut nach oben
    requestAnimationFrame(() => window.scrollTo(0, 0));
    setTimeout(() => window.scrollTo(0, 0), 60);
  } else {
    startseite.hidden = false;
    document.title = startTitel;
    if (element && ziel !== "start") element.scrollIntoView();
    else window.scrollTo(0, 0);
  }

  // Weihnachtsdeko ausblenden, wenn die Ansicht data-ohne-deko hat (Kasse)
  document.body.classList.toggle("ohne-deko", Boolean(istUnterseite && element.hasAttribute("data-ohne-deko")));

  // Menüpunkt hervorheben: „Produkte“ auf Produktseiten, Warenkorb-Symbol im Warenkorb
  let aktiv = null;
  if (ziel === "warenkorb") aktiv = "warenkorb";
  else if (ziel === "anmelden" || ziel === "konto") aktiv = "konto";
  else if (ziel === "faq") aktiv = "faq";
  else if (istUnterseite && ziel.startsWith("produkt-")) aktiv = "produkte";
  document.querySelectorAll("[data-menue]").forEach((link) => {
    if (link.dataset.menue === aktiv) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  // Statistik (nur mit Einwilligung, siehe js/statistik.js)
  messeEreignis("page_view");
  if (istUnterseite && ziel.startsWith("produkt-")) {
    const produkt = ziel.slice("produkt-".length);
    if (KATALOG[produkt]) messeEreignis("view_item", { produkt, wertCent: KATALOG[produkt].preisCent });
  }
}

window.addEventListener("hashchange", zeigeAnsicht);
zeigeAnsicht();

// Beim direkten Öffnen einer Produktseite springt der Browser nach dem Laden
// selbst zum #-Ziel. Danach noch einmal nach ganz oben, damit der Kopfbereich sichtbar ist.
window.addEventListener("load", () => {
  const offen = document.querySelector(".ansicht:not(#startseite):not([hidden])");
  if (offen) window.scrollTo(0, 0);
});


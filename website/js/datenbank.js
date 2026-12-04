/* ==========================================================
   MyBike – Produkte aus der Datenbank (Supabase, Tabelle products)
   Die Datenbank ist die Quelle, das HTML der Rückfall:
   - Name, Preis, Kurztext, Beschreibung und technische Daten kommen
     aus der Datenbank und überschreiben die Werte im HTML.
   - Nur aktive Produkte erscheinen. Ein Produkt mit active = false
     verschwindet aus den Listen und ist nicht mehr kaufbar.
   - Antwortet die Datenbank nicht: Hinweis oben und
     „In den Warenkorb“ gesperrt (gekauft wird nur zu echten Preisen).
   - Die Startseiten-Karten behalten ihre kurze Zeile; dort kommt
     nur der Preis aus der Datenbank.
   - Technische Daten: Reihenfolge wie im HTML, Werte aus der Datenbank.
   Alle Werte werden nur als Text eingesetzt (textContent), nie als HTML.
   Braucht: db-client.js (db) und shop.js (KATALOG, formatEuro, …).
   ========================================================== */
(() => {
  const kaufButtons = () => document.querySelectorAll("[data-warenkorb]");

  // ---------- Hinweisleiste unter dem Kopfbereich ----------
  const hinweis = document.createElement("div");
  hinweis.className = "db-hinweis";
  hinweis.setAttribute("role", "status");
  hinweis.hidden = true;
  const kopf = document.querySelector("header");
  if (kopf) kopf.after(hinweis); else document.body.prepend(hinweis);

  function zeigeHinweis(text) {
    hinweis.textContent = text;
    hinweis.hidden = false;
  }

  // ---------- „In den Warenkorb“ sperren / freigeben ----------
  function sperreKaufen(id, grund) {
    const auswahl = id ? `[data-warenkorb="${id}"]` : "[data-warenkorb]";
    document.querySelectorAll(auswahl).forEach((button) => {
      button.disabled = true;
      button.title = grund;
    });
  }

  function gibKaufenFrei(id) {
    document.querySelectorAll(`[data-warenkorb="${id}"]`).forEach((button) => {
      button.disabled = false;
      button.removeAttribute("title");
    });
  }

  // Solange nichts geladen ist, wird nicht gekauft
  sperreKaufen(null, "Preise werden geladen …");

  // ---------- Werte einer Produktseite und der Karten setzen ----------
  function setzeText(element, text) {
    if (element && typeof text === "string" && text !== "") element.textContent = text;
  }

  function aktualisiereProduktseite(produkt) {
    const seite = document.getElementById(`produkt-${produkt.id}`);
    if (!seite) return;

    setzeText(seite.querySelector(".detail-info h1"), produkt.name);
    setzeText(seite.querySelector('.brotkruemel [aria-current="page"]'), produkt.name);
    setzeText(seite.querySelector(".detail-info .kategorie"), produkt.category);
    setzeText(seite.querySelector(".detail-info .beschreibung"), produkt.short_text);
    seite.dataset.titel = `${produkt.name} – MyBike`;
    if (!seite.hidden) document.title = seite.dataset.titel;

    const bild = seite.querySelector(".detail-bild img");
    if (bild && produkt.image_alt) bild.alt = produkt.image_alt;

    // Beschreibung: Absätze sind in der Datenbank durch eine Leerzeile getrennt
    const beschreibungsBlock = seite.querySelector(".infos .info-block");
    if (beschreibungsBlock && produkt.description) {
      beschreibungsBlock.querySelectorAll("p").forEach((p) => p.remove());
      produkt.description.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).forEach((absatz) => {
        const p = document.createElement("p");
        p.textContent = absatz;
        beschreibungsBlock.append(p);
      });
    }

    // Technische Daten: Reihenfolge aus dem HTML, Werte aus der Datenbank
    const tabelle = seite.querySelector(".datentabelle tbody");
    const details = produkt.details && typeof produkt.details === "object" ? produkt.details : null;
    if (tabelle && details) {
      const erledigt = new Set();
      tabelle.querySelectorAll("tr").forEach((zeile) => {
        const schluessel = zeile.querySelector("th")?.textContent.trim();
        if (schluessel && Object.hasOwn(details, schluessel)) {
          zeile.querySelector("td").textContent = String(details[schluessel]);
          erledigt.add(schluessel);
        } else {
          zeile.remove();               // steht nicht (mehr) in der Datenbank
        }
      });
      // Neue Angaben aus der Datenbank hinten anhängen
      Object.entries(details).forEach(([schluessel, wert]) => {
        if (erledigt.has(schluessel)) return;
        const zeile = document.createElement("tr");
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = schluessel;
        const td = document.createElement("td");
        td.textContent = String(wert);
        zeile.append(th, td);
        tabelle.append(zeile);
      });
    }

    // Kleine Karten „Passt dazu“ auf anderen Produktseiten: voller Name
    document.querySelectorAll(`.produkt.mini h3 a[href="#produkt-${produkt.id}"]`).forEach((link) => {
      link.textContent = produkt.name;
    });

    const verfuegbar = seite.querySelector(".nicht-verfuegbar");
    if (verfuegbar) verfuegbar.remove();
  }

  function blendeProduktAus(id) {
    // Karten auf der Startseite und in „Passt dazu“
    document.querySelectorAll(`.produkt [href="#produkt-${id}"]`).forEach((link) => {
      link.closest(".produkt")?.classList.add("nicht-im-shop");
    });
    // Produktseite: Hinweis statt Kaufen
    const seite = document.getElementById(`produkt-${id}`);
    const preis = seite?.querySelector(".detail-info .preis");
    if (preis && !seite.querySelector(".nicht-verfuegbar")) {
      const p = document.createElement("p");
      p.className = "nicht-verfuegbar";
      p.textContent = "Dieses Produkt ist zurzeit nicht im Shop erhältlich.";
      preis.after(p);
    }
    sperreKaufen(id, "Zurzeit nicht erhältlich");
  }

  // ---------- Laden ----------
  async function ladeProdukte() {
    if (!db) {
      zeigeHinweis("Der Shop ist gerade nicht mit der Datenbank verbunden. Preise ohne Gewähr – bestellen ist im Moment nicht möglich.");
      sperreKaufen(null, "Bestellen ist im Moment nicht möglich");
      return;
    }

    const { data, error } = await db
      .from("products")
      .select("id, name, category, short_text, description, price_cents, image_alt, details")
      .eq("active", true)                     // auch für den Admin: im Shop nur aktive Produkte
      .abortSignal(AbortSignal.timeout(DB_WARTEZEIT_MS));

    if (error || !Array.isArray(data)) {
      console.warn("Produkte konnten nicht geladen werden:", error);
      zeigeHinweis("Die Produktdaten konnten gerade nicht geladen werden. Bitte lade die Seite später neu – bis dahin ist bestellen nicht möglich.");
      sperreKaufen(null, "Bestellen ist im Moment nicht möglich");
      return;
    }

    const ausDb = new Map(data.map((p) => [p.id, p]));

    Object.keys(KATALOG).forEach((id) => {
      const produkt = ausDb.get(id);
      if (!produkt || !Number.isInteger(produkt.price_cents)) {
        delete KATALOG[id];                   // nicht aktiv: auch aus dem Warenkorb
        blendeProduktAus(id);
        return;
      }
      KATALOG[id].name = produkt.name;
      KATALOG[id].preisCent = produkt.price_cents;
      aktualisiereProduktseite(produkt);
      gibKaufenFrei(id);
    });

    // Preise überall neu anzeigen
    document.querySelectorAll("[data-preis]").forEach((element) => {
      const produkt = KATALOG[element.dataset.preis];
      if (produkt) element.textContent = formatEuro(produkt.preisCent);
    });

    // Warenkorb und Kasse mit den echten Preisen neu berechnen
    speichern(laden());
    zeigeWarenkorbSeite();
    zeigeKasse();
    hinweis.hidden = true;
  }

  ladeProdukte().catch((fehler) => {
    console.warn("Produkte konnten nicht geladen werden:", fehler);
    zeigeHinweis("Die Produktdaten konnten gerade nicht geladen werden. Bitte lade die Seite später neu – bis dahin ist bestellen nicht möglich.");
    sperreKaufen(null, "Bestellen ist im Moment nicht möglich");
  });
})();

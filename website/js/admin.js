/* ==========================================================
   MyBike – Verwaltung (admin.html), nur für die Rolle admin
   - Alle Produkte (auch nicht aktive): Preis und „Im Shop“ ändern.
   - Inhalte (CMS, Tag 56): FAQ anlegen, ändern, veröffentlichen, löschen.
   - Alle Kundenkonten: Name, Ort, Rolle (nur lesen).
   - Wer nicht Admin ist, sieht „Kein Zugriff“.
   Nach dem Speichern wird geprüft, ob WIRKLICH eine Zeile geändert
   wurde: Blockiert eine Regel (RLS), meldet Supabase keinen Fehler,
   sondern ändert einfach 0 Zeilen.
   Daten nur als Text einsetzen (textContent), nie als HTML.
   ========================================================== */
(() => {
  const status = document.getElementById("status");
  const bereich = document.getElementById("admin-bereich");
  const abmeldenButton = document.getElementById("abmelden-button");
  const euro = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function zelle(text) {
    const td = document.createElement("td");
    td.textContent = text;
    return td;
  }

  function keinZugriff(text) {
    bereich.hidden = true;
    status.replaceChildren();
    const strong = document.createElement("strong");
    strong.textContent = "Kein Zugriff. ";
    const link = document.createElement("a");
    link.href = "index.html#anmelden";
    link.textContent = "Zur Anmeldung";
    status.append(strong, text + " ", link);
  }

  // "89,90" oder "89.90" oder "89" → 8990 (Cent); ungültig → null
  function zuCent(text) {
    const wert = text.trim().replace(/\s|€/g, "");
    if (!/^\d{1,6}([.,]\d{1,2})?$/.test(wert)) return null;
    const [euroTeil, centTeil = ""] = wert.split(/[.,]/);
    return parseInt(euroTeil, 10) * 100 + parseInt(centTeil.padEnd(2, "0") || "0", 10);
  }

  // ---------- Produkte ----------
  async function ladeProdukte() {
    const tbody = document.getElementById("produkt-zeilen");
    const { data, error } = await db
      .from("products")
      .select("id, name, price_cents, active")
      .order("name");
    tbody.replaceChildren();
    if (error) {
      const tr = document.createElement("tr");
      tr.append(zelle(deutscheFehlermeldung(error)));
      tbody.append(tr);
      return;
    }

    data.forEach((produkt) => {
      const tr = document.createElement("tr");

      const preisFeld = document.createElement("input");
      preisFeld.type = "text";
      preisFeld.inputMode = "decimal";
      preisFeld.value = euro.format(produkt.price_cents / 100);
      preisFeld.setAttribute("aria-label", `Preis für ${produkt.name} in Euro`);

      const aktivFeld = document.createElement("input");
      aktivFeld.type = "checkbox";
      aktivFeld.checked = produkt.active;
      aktivFeld.setAttribute("aria-label", `${produkt.name} im Shop`);

      const button = document.createElement("button");
      button.type = "button";
      button.className = "button";
      button.textContent = "Speichern";

      const meldung = document.createElement("td");
      meldung.className = "zeilen-status";
      meldung.setAttribute("aria-live", "polite");

      const tdPreis = document.createElement("td"); tdPreis.append(preisFeld);
      const tdAktiv = document.createElement("td"); tdAktiv.append(aktivFeld);
      const tdButton = document.createElement("td"); tdButton.append(button);
      tr.append(zelle(produkt.name), tdPreis, tdAktiv, tdButton, meldung);
      tbody.append(tr);

      button.addEventListener("click", async () => {
        const cent = zuCent(preisFeld.value);
        meldung.className = "zeilen-status fehler";
        if (cent === null) {
          meldung.textContent = "Preis ungültig (z. B. 89,90).";
          preisFeld.focus();
          return;
        }

        button.disabled = true;
        meldung.className = "zeilen-status";
        meldung.textContent = "Speichert …";
        try {
          const { data: geaendert, error: fehler } = await db
            .from("products")
            .update({ price_cents: cent, active: aktivFeld.checked })
            .eq("id", produkt.id)
            .select("id, price_cents, active");

          if (fehler) {
            meldung.className = "zeilen-status fehler";
            meldung.textContent = deutscheFehlermeldung(fehler);
          } else if (!geaendert || geaendert.length !== 1) {
            meldung.className = "zeilen-status fehler";
            meldung.textContent = "Nicht gespeichert: keine Zeile geändert (Rechte prüfen).";
          } else {
            preisFeld.value = euro.format(geaendert[0].price_cents / 100);
            aktivFeld.checked = geaendert[0].active;
            meldung.className = "zeilen-status ok";
            meldung.textContent = "Gespeichert ✓";
          }
        } catch (ausnahme) {
          meldung.className = "zeilen-status fehler";
          meldung.textContent = deutscheFehlermeldung(ausnahme);
        } finally {
          button.disabled = false;
        }
      });
    });
  }

  // ---------- Inhalte: FAQ (Mini-CMS, Tag 56) ----------
  //   Lesen, anlegen, ändern, veröffentlichen, löschen. Ob es erlaubt ist,
  //   entscheidet die Datenbank (supabase/faq.sql, nur is_admin()).
  const STATUS_TEXT = { entwurf: "Entwurf", veroeffentlicht: "Veröffentlicht" };
  const datum = new Intl.DateTimeFormat("de-DE", { dateStyle: "short", timeStyle: "short" });

  // Prüft die Felder wie die Datenbank; gibt Werte oder eine Fehlermeldung zurück
  function faqWerte(frage, antwort, reihenfolge, status) {
    const werte = {
      frage: frage.trim(),
      antwort: antwort.trim(),
      reihenfolge: Number(reihenfolge),
      status,
    };
    if (werte.frage.length < 5 || werte.frage.length > 200) return { fehler: "Frage: 5 bis 200 Zeichen." };
    if (werte.antwort.length < 5 || werte.antwort.length > 1000) return { fehler: "Antwort: 5 bis 1000 Zeichen." };
    if (!Number.isInteger(werte.reihenfolge) || werte.reihenfolge < 1 || werte.reihenfolge > 999) {
      return { fehler: "Reihenfolge: ganze Zahl von 1 bis 999." };
    }
    if (!(status in STATUS_TEXT)) return { fehler: "Status ungültig." };
    return { werte };
  }

  function feld(beschriftung, element) {
    const label = document.createElement("label");
    label.className = "feld";
    label.append(beschriftung, element);
    return label;
  }

  function statusAuswahl(wert) {
    const select = document.createElement("select");
    Object.entries(STATUS_TEXT).forEach(([schluessel, text]) => {
      const option = document.createElement("option");
      option.value = schluessel;
      option.textContent = text;
      select.append(option);
    });
    select.value = wert;
    return select;
  }

  // Eine FAQ als bearbeitbare Karte
  function faqKarte(eintrag) {
    const karte = document.createElement("article");
    karte.className = "formular-block faq-karte";
    if (eintrag.status === "entwurf") karte.classList.add("faq-entwurf");

    const kopf = document.createElement("p");
    kopf.className = "faq-kopf";
    const marke = document.createElement("span");
    marke.className = "faq-marke";
    const zeit = document.createElement("span");
    zeit.className = "hinweis-klein";
    kopf.append(marke, " ", zeit);

    const frage = document.createElement("input");
    frage.type = "text"; frage.maxLength = 200; frage.required = true;
    const antwort = document.createElement("textarea");
    antwort.rows = 3; antwort.maxLength = 1000; antwort.required = true;
    const reihenfolge = document.createElement("input");
    reihenfolge.type = "number"; reihenfolge.min = "1"; reihenfolge.max = "999"; reihenfolge.required = true;
    const status = statusAuswahl(eintrag.status);

    const reihe = document.createElement("div");
    reihe.className = "feld-reihe";
    reihe.append(feld("Reihenfolge", reihenfolge), feld("Status", status));

    const speichern = document.createElement("button");
    speichern.type = "button"; speichern.className = "button"; speichern.textContent = "Speichern";
    const loeschen = document.createElement("button");
    loeschen.type = "button"; loeschen.className = "button button-rahmen"; loeschen.textContent = "Löschen";
    const meldung = document.createElement("span");
    meldung.className = "zeilen-status"; meldung.setAttribute("role", "status");
    const knoepfe = document.createElement("div");
    knoepfe.className = "faq-knoepfe";
    knoepfe.append(speichern, loeschen, meldung);

    function zeige(daten) {
      frage.value = daten.frage;
      antwort.value = daten.antwort;
      reihenfolge.value = String(daten.reihenfolge);
      status.value = daten.status;
      marke.textContent = STATUS_TEXT[daten.status];
      zeit.textContent = `geändert ${datum.format(new Date(daten.aktualisiert_am))}`;
      karte.classList.toggle("faq-entwurf", daten.status === "entwurf");
    }
    zeige(eintrag);

    karte.append(kopf, feld("Frage", frage), feld("Antwort", antwort), reihe, knoepfe);

    speichern.addEventListener("click", async () => {
      const { werte, fehler } = faqWerte(frage.value, antwort.value, reihenfolge.value, status.value);
      meldung.className = "zeilen-status fehler";
      if (fehler) { meldung.textContent = fehler; return; }
      speichern.disabled = true;
      meldung.className = "zeilen-status";
      meldung.textContent = "Speichert …";
      try {
        const { data: geaendert, error } = await db.from("faq").update(werte).eq("id", eintrag.id)
          .select("id, frage, antwort, reihenfolge, status, aktualisiert_am");
        if (error) throw error;
        if (!geaendert || geaendert.length !== 1) {
          meldung.className = "zeilen-status fehler";
          meldung.textContent = "Nicht gespeichert: keine Zeile geändert (Rechte prüfen).";
          return;
        }
        zeige(geaendert[0]);
        meldung.className = "zeilen-status ok";
        meldung.textContent = "Gespeichert ✓";
      } catch (ausnahme) {
        meldung.className = "zeilen-status fehler";
        meldung.textContent = deutscheFehlermeldung(ausnahme);
      } finally {
        speichern.disabled = false;
      }
    });

    loeschen.addEventListener("click", async () => {
      if (!window.confirm(`Diese Frage endgültig löschen?\n\n${frage.value}`)) return;
      loeschen.disabled = true;
      try {
        const { data: weg, error } = await db.from("faq").delete().eq("id", eintrag.id).select("id");
        if (error) throw error;
        if (!weg || weg.length !== 1) {
          meldung.className = "zeilen-status fehler";
          meldung.textContent = "Nicht gelöscht (Rechte prüfen).";
          loeschen.disabled = false;
          return;
        }
        karte.remove();
      } catch (ausnahme) {
        meldung.className = "zeilen-status fehler";
        meldung.textContent = deutscheFehlermeldung(ausnahme);
        loeschen.disabled = false;
      }
    });

    return karte;
  }

  async function ladeFaq() {
    const liste = document.getElementById("faq-liste");
    const { data, error } = await db.from("faq")
      .select("id, frage, antwort, reihenfolge, status, aktualisiert_am")
      .order("reihenfolge").order("id");
    liste.replaceChildren();
    if (error) {
      const p = document.createElement("p");
      p.className = "zeilen-status fehler";
      p.textContent = `FAQ nicht geladen: ${deutscheFehlermeldung(error)} (Ist supabase/faq.sql ausgeführt?)`;
      liste.append(p);
      return;
    }
    if (data.length === 0) {
      const p = document.createElement("p");
      p.className = "hinweis-klein";
      p.textContent = "Noch keine Fragen angelegt.";
      liste.append(p);
    }
    data.forEach((eintrag) => liste.append(faqKarte(eintrag)));
  }

  const faqFormular = document.getElementById("faq-neu");
  faqFormular.addEventListener("submit", async (ereignis) => {
    ereignis.preventDefault();
    const f = faqFormular.elements;
    const meldung = faqFormular.querySelector(".zeilen-status");
    const knopf = faqFormular.querySelector("button[type=submit]");
    const { werte, fehler } = faqWerte(f.frage.value, f.antwort.value, f.reihenfolge.value, f.status.value);
    meldung.className = "zeilen-status fehler";
    if (fehler) { meldung.textContent = fehler; return; }
    knopf.disabled = true;
    meldung.className = "zeilen-status";
    meldung.textContent = "Speichert …";
    try {
      const { error } = await db.from("faq").insert(werte);
      if (error) throw error;
      faqFormular.reset();
      meldung.className = "zeilen-status ok";
      meldung.textContent = "Angelegt ✓";
      await ladeFaq();
    } catch (ausnahme) {
      meldung.className = "zeilen-status fehler";
      meldung.textContent = deutscheFehlermeldung(ausnahme);
    } finally {
      knopf.disabled = false;
    }
  });

  // ---------- Kundenkonten ----------
  async function ladeKonten() {
    const tbody = document.getElementById("konto-zeilen");
    const { data, error } = await db
      .from("profiles")
      .select("first_name, last_name, city, role")
      .order("last_name")
      .order("first_name");
    tbody.replaceChildren();
    if (error) {
      const tr = document.createElement("tr");
      tr.append(zelle(deutscheFehlermeldung(error)));
      tbody.append(tr);
      return;
    }
    data.forEach((profil) => {
      const tr = document.createElement("tr");
      const name = `${profil.first_name} ${profil.last_name}`.trim() || "–";
      tr.append(zelle(name), zelle(profil.city || "–"), zelle(profil.role));
      tbody.append(tr);
    });
  }

  // ---------- Start: angemeldet? Admin? ----------
  async function start() {
    if (!db) {
      status.textContent = "Keine Verbindung zur Datenbank: Bitte js/supabase-config.js prüfen.";
      return;
    }

    const { data: { session } } = await db.auth.getSession();
    if (!session) return keinZugriff("Bitte melde dich mit dem Admin-Konto an.");

    abmeldenButton.hidden = false;

    // Nur Anzeige: Geschützt wird in der Datenbank (Regeln mit is_admin()).
    const { data: istAdmin, error } = await db.rpc("is_admin");
    if (error || istAdmin !== true) return keinZugriff("Diese Seite ist nur für Admins.");

    status.textContent = `Angemeldet als ${session.user.email}.`;
    bereich.hidden = false;
    await Promise.all([ladeProdukte(), ladeFaq(), ladeKonten()]);
  }

  abmeldenButton.addEventListener("click", async () => {
    await db.auth.signOut();
    location.href = "index.html";
  });

  start().catch((fehler) => {
    console.warn(fehler);
    status.textContent = deutscheFehlermeldung(fehler);
  });
})();

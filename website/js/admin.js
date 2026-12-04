/* ==========================================================
   MyBike – Verwaltung (admin.html), nur für die Rolle admin
   - Alle Produkte (auch nicht aktive): Preis und „Im Shop“ ändern.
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
    await Promise.all([ladeProdukte(), ladeKonten()]);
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

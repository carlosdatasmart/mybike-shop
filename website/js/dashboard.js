/* ==========================================================
   MyBike – Statistik-Dashboard (dashboard.html), nur für die Rolle admin
   Die Zahlen rechnet die Datenbank (Funktionen dashboard_kennzahlen, chat_dashboard).
   Kontaktanfragen: lesen und „erledigt“ setzen, beides nur für den Admin (RLS).
   Schutz: RLS auf events lässt nur den Admin lesen. Ein normales Konto
   bekäme von der Funktion nur Nullen – auch wenn es diese Prüfung umgeht.
   Daten nur als Text einsetzen (textContent), nie als HTML.
   ========================================================== */
(() => {
  const status = document.getElementById("status");
  const bereich = document.getElementById("dashboard-bereich");
  const abmeldenButton = document.getElementById("abmelden-button");
  const zahl = new Intl.NumberFormat("de-DE");
  const prozent = new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 1 });
  const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

  function setze(id, text) {
    document.getElementById(id).textContent = text;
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

  function zeigeKennzahlen(k) {
    setze("wert-sitzungen", zahl.format(k.sitzungen));
    setze("wert-seitenaufrufe", zahl.format(k.seitenaufrufe));
    setze("wert-produktaufrufe", zahl.format(k.produktaufrufe));
    setze("wert-warenkorb-rate", k.sitzungen > 0 ? prozent.format(k.sitzungen_mit_warenkorb / k.sitzungen) : "–");
    setze("wert-bestellungen", zahl.format(k.bestellungen));
    setze("wert-umsatz", euro.format(k.umsatz_cents / 100));

    const tbody = document.getElementById("top-zeilen");
    tbody.replaceChildren();
    if (!k.top_produkte.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 3;
      td.textContent = "Noch keine Produktaufrufe.";
      tr.append(td);
      tbody.append(tr);
      return;
    }
    k.top_produkte.forEach((p, i) => {
      const tr = document.createElement("tr");
      [`${i + 1}.`, p.name, zahl.format(p.aufrufe)].forEach((text) => {
        const td = document.createElement("td");
        td.textContent = text;
        tr.append(td);
      });
      tbody.append(tr);
    });
  }

  // ---------- Chat-Assistent (Funktion chat_dashboard aus supabase/chat_dashboard.sql) ----------
  const BUDGET_USD_MONAT = 5;      // selbst gesetztes Monatsbudget für den Chat (kein Geheimnis)
  const usd = new Intl.NumberFormat("de-DE", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const datum = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
  const zeitpunkt = new Intl.DateTimeFormat("de-DE", { dateStyle: "short", timeStyle: "short" });

  // Tabelle füllen: zeilen = Liste von Listen mit Text (nur textContent)
  function tabelle(id, zeilen, leerText, spalten) {
    const tbody = document.getElementById(id);
    tbody.replaceChildren();
    if (!zeilen.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = spalten;
      td.textContent = leerText;
      tr.append(td);
      tbody.append(tr);
      return;
    }
    for (const zeile of zeilen) {
      const tr = document.createElement("tr");
      for (const wert of zeile) {
        const td = document.createElement("td");
        if (wert instanceof Node) td.append(wert); else td.textContent = wert;
        tr.append(td);
      }
      tbody.append(tr);
    }
  }

  async function zeigeChat() {
    const chatStatus = document.getElementById("chat-status");
    const { data: c, error } = await db.rpc("chat_dashboard");
    if (error || !c) {
      console.warn("Chat-Dashboard:", error);
      chatStatus.textContent = "Chat-Zahlen nicht verfügbar. Ist supabase/chat_dashboard.sql ausgeführt?";
      chatStatus.hidden = false;
      return;
    }

    // Kosten
    const hochrechnung = c.tag_im_monat > 0 ? c.kosten_monat / c.tag_im_monat * c.tage_im_monat : 0;
    setze("wert-chat-heute", usd.format(c.kosten_heute));
    setze("wert-chat-monat", usd.format(c.kosten_monat));
    setze("wert-chat-hochrechnung", usd.format(hochrechnung));
    setze("wert-chat-budget", `${prozent.format(hochrechnung / BUDGET_USD_MONAT)} von ${usd.format(BUDGET_USD_MONAT)}`);
    setze("wert-chat-schnitt", c.gespraeche > 0 ? usd.format(c.kosten_je_gespraech_schnitt) : "–");
    setze("wert-chat-teuerstes", c.gespraeche > 0 ? usd.format(c.kosten_je_gespraech_max) : "–");

    // Nutzung und Tokens
    setze("wert-chat-gespraeche", zahl.format(c.gespraeche));
    setze("wert-chat-antworten", zahl.format(c.fragen));
    setze("wert-chat-fragen-je", c.gespraeche > 0 ? zahl.format(c.fragen_je_gespraech) : "–");
    setze("wert-chat-tokens", `${zahl.format(c.input_tokens)} / ${zahl.format(c.output_tokens)}`);
    setze("wert-chat-cache", "0 (nicht genutzt)");
    setze("wert-chat-zeit", c.fragen > 0 ? `${zahl.format(c.antwortzeit_ms / 1000)} s` : "–");

    // Fehler und Ablehnungen
    const st = c.status || {};
    const fehler = st.fehler || 0;
    setze("wert-chat-fehler", zahl.format(fehler));
    setze("wert-chat-abgelehnt", zahl.format(st.abgelehnt || 0));
    setze("wert-chat-gekuerzt", zahl.format(st.gekuerzt || 0));
    setze("wert-chat-fehlerquote", c.fragen > 0 ? prozent.format(fehler / c.fragen) : "–");
    setze("chat-fehlercodes", c.fehlercodes.length
      ? "Fehlercodes: " + c.fehlercodes.map((f) => `${f.code} (${zahl.format(f.anzahl)})`).join(", ")
      : "Keine Fehlercodes in den letzten 30 Tagen.");

    // Tabellen
    tabelle("chat-tage", c.je_tag.map((t) => [datum.format(new Date(t.tag + "T12:00:00")),
      zahl.format(t.gespraeche), zahl.format(t.fragen), usd.format(t.kosten)]), "Noch keine Gespräche.", 4);
    const geraete = Object.entries(c.geraete).map(([g, n]) => [`Gerät: ${g}`, zahl.format(n)]);
    tabelle("chat-seiten", [...c.seiten.map((s) => [s.seite, zahl.format(s.fragen)]), ...geraete], "Noch keine Gespräche.", 2);
    tabelle("chat-versionen", c.versionen.map((v) => [v.modell, v.version, zahl.format(v.fragen),
      usd.format(v.kosten), usd.format(v.fragen > 0 ? v.kosten / v.fragen : 0)]), "Noch keine Gespräche.", 5);
  }

  // ---------- Kontaktanfragen (Tabelle kontaktanfragen, RLS: nur Admin) ----------
  async function zeigeKontakte() {
    const kontaktStatus = document.getElementById("kontakt-status");
    const { data, error } = await db.from("kontaktanfragen")
      .select("id, created_at, name, email, anliegen, status")
      .order("status", { ascending: false })          // "neu" vor "erledigt"
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      console.warn("Kontaktanfragen:", error);
      kontaktStatus.textContent = "Kontaktanfragen nicht verfügbar. Ist supabase/kontaktanfragen.sql ausgeführt?";
      tabelle("kontakt-zeilen", [], "–", 6);
      return;
    }
    const offen = data.filter((a) => a.status === "neu").length;
    kontaktStatus.textContent = `${zahl.format(offen)} offen, ${zahl.format(data.length - offen)} erledigt.`;

    tabelle("kontakt-zeilen", data.map((a) => {
      const aktionen = document.createElement("span");
      aktionen.className = "kontakt-aktionen";
      const vorschlag = document.createElement("button");
      vorschlag.type = "button";
      vorschlag.className = "button button-rahmen";
      vorschlag.textContent = "Antwortvorschlag";
      vorschlag.addEventListener("click", () => vorschlagHolen(a, vorschlag));
      aktionen.append(vorschlag);
      if (a.status === "neu") {
        const knopf = document.createElement("button");
        knopf.type = "button";
        knopf.className = "button button-rahmen";
        knopf.textContent = "Erledigt";
        knopf.addEventListener("click", () => erledigt(a.id, knopf));
        aktionen.append(knopf);
      }
      return [zeitpunkt.format(new Date(a.created_at)), a.name, a.email, a.anliegen, a.status, aktionen];
    }), "Noch keine Kontaktanfragen.", 6);
  }

  // ---------- Antwortvorschlag (Bonus 2) ----------
  // Die Funktion "chat" prüft selbst, ob ein Admin angemeldet ist, und schickt Claude
  // nur das Anliegen (ohne Name und E-Mail). Hier wird NICHTS verschickt.
  const vBereich = document.getElementById("vorschlag-bereich");
  const vText = document.getElementById("vorschlag-text");
  const vAn = document.getElementById("vorschlag-an");
  const vStatus = document.getElementById("vorschlag-status");

  let aktuelleAnfrage = null;      // zu welcher Anfrage der Entwurf gehört (Bonus 3: Senden)

  async function vorschlagHolen(anfrage, knopf) {
    knopf.disabled = true;
    const altText = knopf.textContent;
    knopf.textContent = "Claude schreibt …";
    try {
      const { data, error } = await db.functions.invoke("chat", { body: { typ: "vorschlag", anfrage_id: anfrage.id } });
      if (error || !data || typeof data.vorschlag !== "string") {
        let meldung = "Kein Entwurf möglich.";
        try { meldung = (await error?.context?.json())?.fehler || data?.fehler || meldung; } catch { /* leer */ }
        document.getElementById("kontakt-status").textContent = meldung;
        return;
      }
      // Den Namen setzen wir erst hier im Browser ein – Claude bekommt ihn nie.
      vText.value = data.vorschlag.split("[Name]").join(anfrage.name);
      aktuelleAnfrage = anfrage;
      vAn.textContent = `An: ${anfrage.name} <${anfrage.email}> · Anfrage vom ${zeitpunkt.format(new Date(anfrage.created_at))}`;
      vStatus.textContent = data.gekuerzt ? "Hinweis: Der Entwurf wurde an der Längengrenze abgeschnitten." : "";
      vBereich.hidden = false;
      vText.focus();
      vBereich.scrollIntoView({ behavior: "smooth", block: "start" });
    } finally {
      knopf.disabled = false;
      knopf.textContent = altText;
    }
  }

  document.getElementById("vorschlag-kopieren").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(vText.value);
      vStatus.textContent = "Kopiert ✓ – jetzt in deinem E-Mail-Programm einfügen und selbst senden.";
    } catch {
      vText.select();
      vStatus.textContent = "Bitte mit Strg + C kopieren.";
    }
  });
  document.getElementById("vorschlag-schliessen").addEventListener("click", () => {
    vBereich.hidden = true;
    vText.value = "";
    aktuelleAnfrage = null;
    document.getElementById("vorschlag-bestaetigen").hidden = true;
  });

  // ---------- Antwort per E-Mail senden (Bonus 3) ----------
  // Erst nach Bestätigung. Den Empfänger nimmt die Funktion aus der Datenbank, nicht von hier.
  // Bestätigung auf der Seite statt confirm(): Manche Browser blockieren solche Fenster.
  const vSenden = document.getElementById("vorschlag-senden");
  const vBestaetigen = document.getElementById("vorschlag-bestaetigen");
  const bJa = document.getElementById("bestaetigen-ja");

  vSenden.addEventListener("click", () => {
    if (!aktuelleAnfrage) return;
    const betreff = document.getElementById("vorschlag-betreff").value.trim();
    if (/\[[^\]]{1,60}\]/.test(vText.value)) {
      vStatus.textContent = "Bitte zuerst alle Platzhalter in [eckigen Klammern] ausfüllen oder löschen.";
      return;
    }
    vStatus.textContent = "";
    document.getElementById("bestaetigen-an").textContent = `An: ${aktuelleAnfrage.name} <${aktuelleAnfrage.email}>`;
    document.getElementById("bestaetigen-betreff").textContent = `Betreff: ${betreff}`;
    document.getElementById("bestaetigen-hinweis").textContent =
      aktuelleAnfrage.status === "erledigt" ? "Hinweis: Diese Anfrage ist schon als erledigt markiert." : "";
    vBestaetigen.hidden = false;
    bJa.focus();
  });

  document.getElementById("bestaetigen-nein").addEventListener("click", () => {
    vBestaetigen.hidden = true;
    vStatus.textContent = "Nicht gesendet.";
    vSenden.focus();
  });

  bJa.addEventListener("click", async () => {
    if (!aktuelleAnfrage) return;
    vBestaetigen.hidden = true;
    const betreff = document.getElementById("vorschlag-betreff").value.trim();
    const text = vText.value.trim();
    vSenden.disabled = true;
    vStatus.textContent = "Wird gesendet …";
    try {
      const { data, error } = await db.functions.invoke("chat", {
        body: { typ: "senden", anfrage_id: aktuelleAnfrage.id, betreff, text },
      });
      if (error || !data?.ok) {
        let meldung = "Nicht gesendet.";
        try { meldung = (await error?.context?.json())?.fehler || data?.fehler || meldung; } catch { /* leer */ }
        vStatus.textContent = meldung;
        return;
      }
      vStatus.textContent = `Gesendet ✓ an ${aktuelleAnfrage.email}. Die Anfrage ist jetzt erledigt.`;
      aktuelleAnfrage.status = "erledigt";
      await zeigeKontakte();
    } finally {
      vSenden.disabled = false;
    }
  });

  async function erledigt(id, knopf) {
    knopf.disabled = true;
    const { data, error } = await db.from("kontaktanfragen")
      .update({ status: "erledigt", erledigt_at: new Date().toISOString() })
      .eq("id", id)
      .select("id");
    if (error || !data || data.length !== 1) {
      console.warn("Erledigt:", error);
      document.getElementById("kontakt-status").textContent = "Nicht gespeichert: keine Zeile geändert (Rechte prüfen).";
      knopf.disabled = false;
      return;
    }
    await zeigeKontakte();
  }

  async function start() {
    if (!db) {
      status.textContent = "Keine Verbindung zur Datenbank: Bitte js/supabase-config.js prüfen.";
      return;
    }

    const { data: { session } } = await db.auth.getSession();
    if (!session) return keinZugriff("Bitte melde dich mit dem Admin-Konto an.");
    abmeldenButton.hidden = false;

    // Nur Anzeige: Geschützt wird in der Datenbank (RLS mit is_admin()).
    const { data: istAdmin, error: rollenFehler } = await db.rpc("is_admin");
    if (rollenFehler || istAdmin !== true) return keinZugriff("Diese Seite ist nur für Admins.");

    const { data: kennzahlen, error } = await db.rpc("dashboard_kennzahlen", { tage: 30 });
    if (error || !kennzahlen) {
      console.warn("Kennzahlen:", error);
      status.textContent = "Die Statistik konnte nicht geladen werden. Ist supabase/tracking.sql ausgeführt?";
      return;
    }

    status.textContent = `Angemeldet als Admin. Stand: ${new Date().toLocaleString("de-DE")}.`;
    zeigeKennzahlen(kennzahlen);
    bereich.hidden = false;
    await zeigeChat();
    await zeigeKontakte();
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

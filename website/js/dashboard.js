/* ==========================================================
   MyBike – Statistik-Dashboard (dashboard.html), nur für die Rolle admin
   Die Zahlen rechnet die Datenbank (Funktion dashboard_kennzahlen).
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

  // Chat-Kennzahlen (Funktion chat_kennzahlen aus supabase/chat_protokoll.sql)
  async function zeigeChat() {
    const chatStatus = document.getElementById("chat-status");
    const { data: c, error } = await db.rpc("chat_kennzahlen", { tage: 30 });
    if (error || !c) {
      console.warn("Chat-Kennzahlen:", error);
      chatStatus.textContent = "Chat-Zahlen nicht verfügbar. Ist supabase/chat_protokoll.sql ausgeführt?";
      chatStatus.hidden = false;
      return;
    }
    const usd = new Intl.NumberFormat("de-DE", { style: "currency", currency: "USD", maximumFractionDigits: 4 });
    setze("wert-chat-gespraeche", zahl.format(c.gespraeche));
    setze("wert-chat-antworten", zahl.format(c.antworten));
    setze("wert-chat-kosten", usd.format(c.kosten_usd));
    setze("wert-chat-tokens", `${zahl.format(c.input_tokens)} / ${zahl.format(c.output_tokens)}`);
    setze("wert-chat-zeit", c.antworten > 0 ? `${zahl.format(c.antwortzeit_ms / 1000)} s` : "–");
    setze("wert-chat-probleme", `${zahl.format(c.fehler)} / ${zahl.format(c.abgelehnt)} / ${zahl.format(c.gekuerzt)}`);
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

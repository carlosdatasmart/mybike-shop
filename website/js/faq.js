/* ==========================================================
   MyBike – FAQ aus der Datenbank (Mini-CMS, Tag 56)
   - Liest NUR veröffentlichte Fragen aus der Tabelle faq
     (RLS in supabase/faq.sql: Entwürfe sieht hier niemand).
   - Die Datenbank überschreibt die Liste im HTML. Ohne Datenbank
     bleibt die Liste aus dem HTML stehen.
   - Nur als Text einsetzen (textContent), nie als HTML:
     Inhalte aus der Datenbank sind Daten, keine Befehle (Schutz vor XSS).
   ========================================================== */
(() => {
  const liste = document.getElementById("faq-liste");
  if (!liste || typeof db === "undefined" || !db) return;

  async function ladeFaq() {
    const { data, error } = await db.from("faq")
      .select("frage, antwort")
      .eq("status", "veroeffentlicht")
      .order("reihenfolge")
      .order("id");
    if (error) {
      console.warn("FAQ aus der Datenbank nicht geladen, zeige HTML-Stand:", error.message);
      return;
    }
    const neu = data.map(({ frage, antwort }) => {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = frage;
      const p = document.createElement("p");
      p.textContent = antwort;
      details.append(summary, p);
      return details;
    });
    if (neu.length === 0) {
      const p = document.createElement("p");
      p.textContent = "Zurzeit sind keine Fragen veröffentlicht.";
      neu.push(p);
    }
    liste.replaceChildren(...neu);
  }

  ladeFaq().catch((fehler) => console.warn("FAQ:", fehler));
})();

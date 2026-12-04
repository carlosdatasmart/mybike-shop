/* ==========================================================
   MyBike – Registrieren, Anmelden und Mein Konto (Supabase Auth)
   - Registrieren: Vorname, Nachname, E-Mail, Passwort (mind. 8 Zeichen).
     Die Namen gehen als Registrierungsangaben mit; das Profil legt
     die Datenbank selbst an (Trigger handle_new_user).
   - Mein Konto: Name und E-Mail anzeigen, Adresse ändern, abmelden.
   - Im Menü steht „Anmelden“ oder „Mein Konto“.
   Die Rolle (kunde/admin) wird hier NIE gesetzt: nur im SQL Editor.
   Daten aus der Datenbank nur als Text einsetzen (textContent).
   Braucht: db-client.js (db, deutscheFehlermeldung) und shop.js (zeigeMeldung).
   ========================================================== */
(() => {
  const menueLink = document.getElementById("konto-link");
  const anmeldeFormular = document.getElementById("anmelde-formular");
  const registrierFormular = document.getElementById("registrier-formular");
  const adressFormular = document.getElementById("adress-formular");
  const abmeldenButton = document.getElementById("abmelden-button");
  if (!menueLink || !anmeldeFormular || !registrierFormular || !adressFormular) return;

  const EMAIL_MUSTER = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let nutzer = null;            // angemeldete Person (oder null)
  let sitzungBekannt = false;   // erst nach der ersten Antwort von Supabase wissen wir, ob jemand angemeldet ist

  // ---------- Hilfsfunktionen für Meldungen im Formular ----------
  function zeigeFehler(formular, text) {
    const fehler = formular.querySelector(".konto-fehler");
    const erfolg = formular.querySelector(".konto-erfolg");
    if (erfolg) erfolg.hidden = true;
    fehler.textContent = text;
    fehler.hidden = !text;
  }

  function zeigeErfolg(formular, text) {
    zeigeFehler(formular, "");
    const erfolg = formular.querySelector(".konto-erfolg");
    erfolg.textContent = text;
    erfolg.hidden = false;
  }

  function sperre(formular, gesperrt) {
    formular.querySelector('button[type="submit"]').disabled = gesperrt;
  }

  // ---------- Ohne Datenbank: Formulare sperren ----------
  if (!db) {
    document.getElementById("konto-offline").hidden = false;
    sperre(anmeldeFormular, true);
    sperre(registrierFormular, true);
    return;
  }

  // ---------- Menü und Weiterleitung ----------
  function aktualisiereMenue() {
    menueLink.textContent = nutzer ? "Mein Konto" : "Anmelden";
    menueLink.href = nutzer ? "#konto" : "#anmelden";
  }

  // Mein Konto nur mit Anmeldung, Anmelden nur ohne
  function pruefeAnsicht() {
    if (!sitzungBekannt) return;
    if (location.hash === "#konto" && !nutzer) location.replace("#anmelden");
    else if (location.hash === "#anmelden" && nutzer) location.replace("#konto");
    else if (location.hash === "#konto") zeigeKonto();
  }

  window.addEventListener("hashchange", pruefeAnsicht);

  db.auth.onAuthStateChange((ereignis, sitzung) => {
    nutzer = sitzung ? sitzung.user : null;
    sitzungBekannt = true;
    aktualisiereMenue();
    // Supabase empfiehlt: in diesem Rückruf keine weiteren Abfragen direkt starten
    setTimeout(pruefeAnsicht, 0);
  });

  // ---------- Anmelden ----------
  anmeldeFormular.addEventListener("submit", async (ereignis) => {
    ereignis.preventDefault();
    const email = anmeldeFormular.email.value.trim();
    const passwort = anmeldeFormular.passwort.value;

    if (!EMAIL_MUSTER.test(email)) return zeigeFehler(anmeldeFormular, "Bitte gib eine gültige E-Mail-Adresse ein.");
    if (passwort.length < 8) return zeigeFehler(anmeldeFormular, "Das Passwort hat mindestens 8 Zeichen.");

    sperre(anmeldeFormular, true);
    zeigeFehler(anmeldeFormular, "");
    try {
      const { error } = await db.auth.signInWithPassword({ email, password: passwort });
      if (error) return zeigeFehler(anmeldeFormular, deutscheFehlermeldung(error));
      anmeldeFormular.reset();
      zeigeMeldung("Du bist angemeldet.");
      location.hash = "#konto";
    } catch (fehler) {
      zeigeFehler(anmeldeFormular, deutscheFehlermeldung(fehler));
    } finally {
      sperre(anmeldeFormular, false);
    }
  });

  // ---------- Registrieren ----------
  registrierFormular.addEventListener("submit", async (ereignis) => {
    ereignis.preventDefault();
    const vorname = registrierFormular.vorname.value.trim();
    const nachname = registrierFormular.nachname.value.trim();
    const email = registrierFormular.email.value.trim();
    const passwort = registrierFormular.passwort.value;

    if (!vorname || !nachname) return zeigeFehler(registrierFormular, "Bitte gib Vor- und Nachnamen ein.");
    if (vorname.length > 100 || nachname.length > 100) return zeigeFehler(registrierFormular, "Vor- und Nachname dürfen höchstens 100 Zeichen haben.");
    if (!EMAIL_MUSTER.test(email)) return zeigeFehler(registrierFormular, "Bitte gib eine gültige E-Mail-Adresse ein.");
    if (passwort.length < 8) return zeigeFehler(registrierFormular, "Das Passwort braucht mindestens 8 Zeichen.");
    if (passwort.length > 72) return zeigeFehler(registrierFormular, "Das Passwort darf höchstens 72 Zeichen haben.");

    sperre(registrierFormular, true);
    zeigeFehler(registrierFormular, "");
    try {
      const { data, error } = await db.auth.signUp({
        email,
        password: passwort,
        options: {
          // Registrierungsangaben: daraus legt der Trigger das Profil an (ohne Rolle!)
          data: { first_name: vorname, last_name: nachname },
          emailRedirectTo: location.href.split("#")[0] + "#konto",
        },
      });
      if (error) return zeigeFehler(registrierFormular, deutscheFehlermeldung(error));

      registrierFormular.reset();
      if (data.session) {
        zeigeMeldung(`Willkommen, ${vorname}! Dein Konto ist angelegt.`);
        location.hash = "#konto";
      } else {
        // E-Mail-Bestätigung ist in Supabase eingeschaltet
        zeigeErfolg(registrierFormular, "Fast geschafft: Bitte bestätige deine E-Mail-Adresse über den Link in der E-Mail. Danach kannst du dich anmelden.");
      }
    } catch (fehler) {
      zeigeFehler(registrierFormular, deutscheFehlermeldung(fehler));
    } finally {
      sperre(registrierFormular, false);
    }
  });

  // ---------- Mein Konto anzeigen ----------
  async function zeigeKonto() {
    if (!nutzer) return;
    document.getElementById("konto-email").textContent = nutzer.email || "–";
    zeigeFehler(adressFormular, "");

    const { data: profil, error } = await db
      .from("profiles")
      .select("first_name, last_name, street, postal_code, city")
      .eq("id", nutzer.id)
      .maybeSingle();

    if (error || !profil) {
      if (error) console.warn("Profil konnte nicht geladen werden:", error);
      document.getElementById("konto-name").textContent = "–";
      zeigeFehler(adressFormular, "Dein Profil konnte gerade nicht geladen werden. Bitte später erneut versuchen.");
      sperre(adressFormular, true);
      return;
    }

    const name = `${profil.first_name} ${profil.last_name}`.trim();
    document.getElementById("konto-name").textContent = name || "–";
    adressFormular.strasse.value = profil.street || "";
    adressFormular.plz.value = profil.postal_code || "";
    adressFormular.ort.value = profil.city || "";
    sperre(adressFormular, false);
  }

  // ---------- Adresse speichern ----------
  adressFormular.addEventListener("submit", async (ereignis) => {
    ereignis.preventDefault();
    if (!nutzer) return;

    const strasse = adressFormular.strasse.value.trim();
    const plz = adressFormular.plz.value.trim();
    const ort = adressFormular.ort.value.trim();

    if (plz && !/^[0-9]{5}$/.test(plz)) return zeigeFehler(adressFormular, "Die PLZ hat genau 5 Ziffern.");
    if (strasse.length > 120 || ort.length > 80) return zeigeFehler(adressFormular, "Straße oder Ort ist zu lang.");

    sperre(adressFormular, true);
    try {
      const { data, error } = await db
        .from("profiles")
        .update({ street: strasse || null, postal_code: plz || null, city: ort || null })
        .eq("id", nutzer.id)
        .select("id");

      if (error) return zeigeFehler(adressFormular, deutscheFehlermeldung(error));
      // Prüfen, ob wirklich eine Zeile geändert wurde (sonst hat eine Regel blockiert)
      if (!data || data.length !== 1) return zeigeFehler(adressFormular, "Die Adresse wurde nicht gespeichert. Bitte melde dich neu an.");
      zeigeErfolg(adressFormular, "Adresse gespeichert.");
    } catch (fehler) {
      zeigeFehler(adressFormular, deutscheFehlermeldung(fehler));
    } finally {
      sperre(adressFormular, false);
    }
  });

  // ---------- Abmelden ----------
  abmeldenButton.addEventListener("click", async () => {
    abmeldenButton.disabled = true;
    await db.auth.signOut();
    abmeldenButton.disabled = false;
    zeigeMeldung("Du bist abgemeldet.");
    location.hash = "#start";
  });
})();

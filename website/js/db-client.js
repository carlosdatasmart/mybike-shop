/* ==========================================================
   MyBike – Verbindung zu Supabase (für index.html und admin.html)
   Erzeugt EINEN Client aus js/supabase-config.js.
   Fehlen die Werte (noch Platzhalter) oder fehlt die Bibliothek,
   ist "db" null: Die Seite zeigt dann einen Hinweis statt Fehlern.
   ========================================================== */
const db = (() => {
  const konfig = typeof SUPABASE_KONFIG === "object" ? SUPABASE_KONFIG : null;
  if (!konfig || !window.supabase) return null;

  const { url, publishableKey } = konfig;

  // Sicherheitsbremse: Ein Secret Key gehört NIE in die Website.
  if (String(publishableKey).startsWith("sb_secret_")) {
    console.error("In supabase-config.js steht ein Secret Key! Sofort entfernen und den Schlüssel in Supabase neu erzeugen.");
    return null;
  }

  const urlOk = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && !url.includes("DEIN-PROJEKT");
  const keyOk = /^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) && !publishableKey.includes("DEIN-SCHLUESSEL");
  if (!urlOk || !keyOk) return null;

  return window.supabase.createClient(url, publishableKey);
})();

// Wie lange wir auf die Datenbank warten, bevor wir aufgeben (Millisekunden)
const DB_WARTEZEIT_MS = 8000;

// Fehler von Supabase in verständliches Deutsch übersetzen.
// Es wird nie die technische Originalmeldung angezeigt (nichts verraten).
function deutscheFehlermeldung(fehler) {
  const code = fehler && (fehler.code || fehler.error_code);
  const texte = {
    invalid_credentials: "E-Mail-Adresse oder Passwort ist falsch.",
    user_already_exists: "Für diese E-Mail-Adresse gibt es schon ein Konto. Bitte melde dich an.",
    email_exists: "Für diese E-Mail-Adresse gibt es schon ein Konto. Bitte melde dich an.",
    weak_password: "Das Passwort ist zu schwach. Bitte mindestens 8 Zeichen verwenden.",
    email_address_invalid: "Diese E-Mail-Adresse wird nicht angenommen. Bitte eine andere verwenden.",
    validation_failed: "Bitte prüfe deine Eingaben.",
    email_not_confirmed: "Bitte bestätige zuerst deine E-Mail-Adresse (Link in der E-Mail).",
    over_email_send_rate_limit: "Gerade wurden zu viele E-Mails verschickt. Bitte später noch einmal versuchen.",
    over_request_rate_limit: "Zu viele Versuche. Bitte warte kurz und versuche es dann erneut.",
    signup_disabled: "Registrieren ist gerade ausgeschaltet.",
    "42501": "Dafür fehlen die Rechte.",
    "23514": "Ein Wert ist ungültig. Bitte prüfe deine Eingaben.",
  };
  if (code && texte[code]) return texte[code];
  if (fehler && (fehler.name === "AbortError" || fehler.name === "AuthRetryableFetchError" || /fetch/i.test(fehler.message || ""))) {
    return "Keine Verbindung zur Datenbank. Bitte später erneut versuchen.";
  }
  return "Das hat leider nicht geklappt. Bitte später erneut versuchen.";
}

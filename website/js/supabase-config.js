/* ==========================================================
   MyBike – Zugangsdaten für Supabase
   Hier stehen NUR zwei öffentliche Werte:
   - Project URL      (https://….supabase.co)
   - Publishable Key  (beginnt mit sb_publishable_)
   Der Publishable Key ist öffentlich gedacht: Geschützt wird über
   die Rechte (grant) und Zugriffsregeln (RLS) in der Datenbank.

   NIE hier eintragen: den Secret Key (sb_secret_…) und das
   Datenbank-Passwort. Die gehören nicht in die Website, nicht ins
   Repository, nicht in den Browser.

   Wenn du die Project URL änderst: auch in der Content-Security-Policy
   (connect-src) in index.html und admin.html eintragen.
   ========================================================== */
const SUPABASE_KONFIG = Object.freeze({
  url: "https://eaexxoxplucektqwssbp.supabase.co",
  publishableKey: "sb_publishable_LF3BcqQSOaT-IHsFGzOxsQ_TJoslMf8",
});

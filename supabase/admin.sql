-- =====================================================================
-- MyBike – admin.sql: einem Konto die Rolle admin geben
-- 1. Zuerst auf der Website ein zweites Konto registrieren,
--    z. B. deinname+admin@deine-domain.de (example.org lehnt Supabase ab).
-- 2. Unten die E-Mail-Adresse eintragen.
-- 3. Im SQL Editor als postgres ausführen. Erwartet: 1 Zeile geändert.
-- Diese Datei enthält keine Passwörter. Die echte Adresse nicht committen,
-- wenn du sie nicht veröffentlichen willst: nach dem Ausführen wieder
-- auf den Platzhalter zurücksetzen.
-- =====================================================================
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where email = 'DEINE-ADRESSE+admin@beispiel.de'   -- <- hier eintragen
);

-- Kontrolle: wer ist Admin?
select p.first_name, p.last_name, p.role, u.email
from public.profiles p
join auth.users u on u.id = p.id
order by p.role, u.email;

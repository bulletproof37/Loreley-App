# Buchungsportal

Oberfläche (React, GitHub Pages) + Datenbank und Anmeldung (Supabase).

- `src/` Portal, `src/public/` öffentlicher Belegungskalender (`kalender.html`)
- `supabase/migrations/` Tabellen, Buchungsregeln und Zugriffsschutz
- `scripts/sqlite_to_sql.py` Übernahme aus dem alten Portal

**Dieses Repository ist öffentlich: niemals Gästedaten, Backups oder Passwörter einchecken.**
Der Schutz der Daten liegt in der Datenbank (`private.is_owner()`): Zugriff hat nur das hinterlegte
Konto nach Passwort und zweitem Faktor.

## Entwicklung

Node 22 oder neuer. `.env.example` nach `.env.local` kopieren und ausfüllen, dann:

    npm ci
    npm run dev
    npm test

## Einrichtung

1. **Supabase:** Projekt in einer EU-Region anlegen.
2. **SQL-Editor:** `0001_init.sql`, danach `0002_requests.sql` ausführen.
3. **Authentication:** Registrierung („Allow new users to sign up“) ausschalten, Mindestlänge des
   Passworts auf 12 setzen, als Site URL und Redirect URL die Adresse der GitHub-Seite eintragen.
4. **Authentication > Users:** das eine Konto anlegen und danach im SQL-Editor freischalten:

       insert into private.owner (user_id) select id from auth.users where email = 'ADRESSE';

5. **Daten übernehmen:** Import-Datei erzeugen und im SQL-Editor oder mit `psql` ausführen.

       python3 scripts/sqlite_to_sql.py BACKUP.db ../import/import.sql ../import/zusatz-einstellungen.json

6. **GitHub:** unter Settings > Secrets and variables > Actions > *Variables* `VITE_SUPABASE_URL` und
   `VITE_SUPABASE_KEY` (öffentlicher Schlüssel) eintragen, unter Settings > Pages als Quelle
   „GitHub Actions“ wählen. Jeder Push auf `main` veröffentlicht die Seite.
7. Anmelden und **sofort** den zweiten Faktor einrichten, danach ein zweites Gerät hinzufügen.

## Öffentlicher Kalender

Ausgeschaltet, bis er im SQL-Editor freigegeben wird:

    insert into public.settings values ('public_calendar', 'on')
      on conflict (key) do update set value = excluded.value;

Für das Anfrageformular dasselbe mit `public_requests`. Einbinden:

    <iframe src="https://…/kalender.html" title="Belegungskalender" style="width:100%;height:1100px;border:0"></iframe>

## Versehentlich geändert oder gelöscht?

`public.audit_log` enthält 90 Tage lang den alten Stand jeder Änderung.

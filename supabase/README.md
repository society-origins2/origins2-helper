# Supabase – Freunde-Zugang (LEG-01, Phase 2)

Diese Anleitung ist für die **Projektleitung**. Hier wird nichts automatisch ausgeführt:
keine Migration läuft von selbst, nichts wird beim Mergen eingespielt.
Alle Schritte im Supabase-Dashboard, bei Discord und bei Cloudflare macht die Projektleitung selbst,
in der hier genannten Reihenfolge. **Keine kostenpflichtigen Funktionen einschalten.**

## Was die Änderung macht

| Teil | Datei | Wirkung |
|---|---|---|
| Migration | `migrations/20261205120000_leg01_freunde_zugang.sql` | Freundesliste `freunde.zugang`, RPC `freund_profil`, Auth-Hook, RLS „nur Freunde lesen“, öffentliche View `wiki_fortschritt` (ohne Namen), neue RPCs ohne Namensfeld |
| Rollback | `rollback/20261205120000_leg01_freunde_zugang_rollback.sql` | schließt den Freunde-Zugang wieder **vollständig** (fail closed), ohne Datenverlust |
| Tests | `tests/leg01-db.test.mjs`, `tests/nachbildung_produktion.sql` | prüfen Migration, Rechte, Hook und Rollback gegen eine **lokale** Supabase (siehe unten) |

Auf der Website:

| Datei | Schalter | Ausgeliefert |
|---|---|---|
| `js/friends-config.js` | `FRIENDS_LOGIN_ENABLED` | `false` |
| `wiki-sammeln/wiki-config.js` | `WIKI_OPEN` | `false` |
| `js/forms-api.js` | `FORMS_API_URL`, `FORMS_ENABLED["wiki-upload" / "wiki-event" / "wiki-icons" / translation]` | leer / `false` |

Solange diese Schalter aus sind, baut die Seite **keine Verbindung** zu Supabase auf.

## Reihenfolge

### 0. Voraussetzungen

- Sofortmaßnahme E1 ist eingespielt (HQ: `development/sql/leg01-e1/02_sofortmassnahme.sql`) und `03_kontrolle.sql` zeigt überall `ok = true`.
- Die Ausgabe von `01_inventar.sql` liegt vor. **Vor der Migration vergleichen** (Abschnitt E4/F des Inventars):
  - Spalten und Typen von `wiki_pakete`, `wiki_kommentare`, `wiki_seiten` passen zu dem, was die Migration erwartet (`pfad`, `status`, `ist_paket`, `bearbeiter`; `art`, `stelle`, `name`, `text`, `erstellt`, `erledigt`; `pfad`, `geprueft`, `offen`, `daten`, `stand`).
  - Die Logik der alten RPCs `claim_paket`, `release_paket`, `kommentar_senden` ist in den neuen Funktionen abgebildet (die Migration entfernt **alle** alten Überladungen).
  - Weicht etwas ab: **nicht einspielen**, sondern melden.

### 1. Sicherung

Dashboard → **Database → Backups**: Stand prüfen (im kostenlosen Tarif tägliche Sicherung).
Zusätzlich die drei Tabellen als CSV exportieren (Table Editor → Export).

### 2. Migration einspielen

Dashboard → **SQL Editor** → Inhalt von `migrations/20261205120000_leg01_freunde_zugang.sql` einfügen → **Run**.

- Alles läuft in **einer Transaktion**. Am Ende prüft ein Kontrollblock die Rechte;
  passt etwas nicht, bricht er ab und **nichts** bleibt geändert.
- Erwartete Meldung am Ende: `LEG-01 Phase 2: Selbstkontrolle ok.`
- Zweimal ausführen geht nicht (bricht sauber ab, weil das Schema `freunde` schon existiert).

### 3. Discord-Anmeldung einrichten

1. Discord Developer Portal → **New Application** (Name z. B. „Origins2 Helper Login“) → **OAuth2**.
   - Redirect: `https://<projekt-ref>.supabase.co/auth/v1/callback`
   - Client ID und Client Secret kopieren. Das **Client Secret** gehört nur ins Supabase-Dashboard – nirgends sonst hin (kein Repo, kein Issue, kein Chat).
2. Supabase → **Authentication → Sign In / Providers → Discord**: aktivieren, Client ID und Secret eintragen.
3. Supabase → **Authentication → Sign In / Providers**:
   - **E-Mail-Anmeldung ausschalten** (Email provider aus), **Telefon aus**, **Anonymous sign-ins aus**.
   - „Allow new users to sign up“ **an lassen** – sonst kann auch ein eingeladener Freund kein Konto bekommen. Wer ein Konto bekommt, entscheidet der Hook (Schritt 5).
   - **Manual linking aus.**
4. Supabase → **Authentication → URL Configuration**:
   - Site URL: `https://society-origins2.github.io/origins2-helper/`
   - Redirect URLs: `https://society-origins2.github.io/origins2-helper/wiki-sammeln/**` und `https://society-origins2.github.io/origins2-helper/uebersetzen/**`
   - Keine fremden Adressen eintragen. Für einen lokalen Test kann vorübergehend `http://localhost:8080/**` dazu – danach wieder entfernen.

Hinweis Datenschutz: Discord übermittelt bei dieser Anmeldung **immer** die E-Mail-Adresse, Supabase speichert sie in `auth.users`. Wir nutzen sie nicht. So steht es auch in der Datenschutzerklärung.

### 4. Freundesliste füllen

Discord-ID eines Freundes: in Discord unter Einstellungen → Erweitert → Entwicklermodus an, dann Rechtsklick auf die Person → „Nutzer-ID kopieren“.
**Nur mit Zustimmung der Person** eintragen. Der Anzeigename ist, was andere Freunde sehen.

```sql
insert into freunde.zugang (discord_id, anzeigename, rolle)
values ('<discord-id>', '<Anzeigename>', 'freund');   -- 'admin' darf zusätzlich fremde Pakete freigeben
```

Jemanden entfernen (wirkt sofort auf alle Daten, weil jede Abfrage die Liste prüft):

```sql
update freunde.zugang set aktiv = false where discord_id = '<discord-id>';
```

Danach unter **Authentication → Users** das Konto löschen, damit auch die Anmeldung im Browser endet.
Einträge der Person bleiben mit ihrem Anzeigenamen erhalten; `bearbeiter_id`/`autor_id` werden dabei leer. Auf Wunsch die Einträge zusätzlich löschen.

### 5. Auth-Hook einschalten

Supabase → **Authentication → Hooks** → **Before User Created** → Typ **Postgres** → Schema `freunde`, Funktion `vor_kontoanlage` → aktivieren.

Ab jetzt bekommt nur ein Discord-Konto, das aktiv auf der Freundesliste steht, überhaupt ein Konto.
Alle anderen sehen auf der Seite „Dieses Discord-Konto ist nicht freigeschaltet“.

Kurzprüfung (SQL Editor): Hook als Auth-Dienst ausführbar, nicht für Besucher:

```sql
select has_function_privilege('supabase_auth_admin', 'freunde.vor_kontoanlage(jsonb)', 'execute') as auth_darf,  -- true
       has_function_privilege('anon', 'freunde.vor_kontoanlage(jsonb)', 'execute')                as anon_darf;  -- false
```

### 6. Formular-Worker (Cloudflare)

Worker → Settings → Variables and Secrets (alles als **Text**, kein Secret nötig – beides ist öffentlich):

- `SUPABASE_URL` = `https://<projekt-ref>.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` = der Publishable Key (`sb_publishable_…`) – **nie** der Secret-/Service-Key
- `SUPABASE_LEGACY_HS256` **nicht** setzen, solange das Projekt asymmetrische JWT-Schlüssel nutzt (Dashboard → Project Settings → JWT Keys). Nur falls dort noch der alte HS256-Schlüssel aktiv ist: `1` – dann prüft der Worker solche Tokens beim Auth-Server. Ein JWT-Secret gehört **nie** in den Worker.

Siehe auch `worker/FORMULARE-ANLEITUNG.md`, Abschnitt 9.

### 7. Test mit einem Freundes-Konto (vor dem Freischalten)

Lokal (eigener Rechner) die Seite mit eingeschalteten Schaltern starten und mit einem eingetragenen Discord-Konto anmelden. Prüfen:

- Anmeldung klappt, oben steht „Angemeldet als <Anzeigename>“.
- Ein **nicht** eingetragenes Discord-Konto wird abgewiesen (und taucht unter Authentication → Users nicht auf).
- Abgemeldet sieht man nur den Fortschritt, **keine Namen**.

### 8. Freischalten auf der Seite

Per Pull Request (Merge nur durch die Projektleitung):

- `js/friends-config.js`: `FRIENDS_LOGIN_ENABLED = true`
- `wiki-sammeln/wiki-config.js`: `WIKI_OPEN = true`
- `js/forms-api.js`: `FORMS_API_URL` (falls noch leer) und `FORMS_ENABLED` für `wiki-upload`, `wiki-event`, `wiki-icons`, `translation` auf `true`

## Zurück, falls etwas nicht stimmt

Vom schnellsten zum gründlichsten:

1. Seite: `FRIENDS_LOGIN_ENABLED = false` und `WIKI_OPEN = false` → keine Verbindung mehr zu Supabase.
2. Worker: `SUPABASE_URL` entfernen → Freundes-Formulare antworten `503 not_open`.
3. Dashboard: Hook ausschalten (Authentication → Hooks).
4. SQL Editor: `rollback/20261205120000_leg01_freunde_zugang_rollback.sql` – schließt alles (keine Rechte für `anon`/`authenticated`), **ohne** den alten öffentlichen Zustand herzustellen. Daten und Freundesliste bleiben erhalten.

Der alte, öffentliche Zustand wird bewusst **nicht** wiederhergestellt (Entscheidung LEG-01).

## Tests gegen eine lokale Supabase (für Entwickler)

Nichts davon berührt das echte Projekt.

```bash
supabase start
```

```bash
SB_LOCAL_DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres SB_LOCAL_API=http://127.0.0.1:54321 SB_LOCAL_PUBLISHABLE_KEY=<lokaler publishable key aus "supabase status"> SB_LOCAL_JWT_SECRET=<lokales JWT-Secret aus "supabase status"> npm run test:db
```

Ohne diese Variablen überspringt `npm run test:db` alle Tests; zeigen sie nicht auf `127.0.0.1`/`localhost`, bricht der Test ab. Das lokale JWT-Secret ist ein öffentlich bekannter Testwert der lokalen Umgebung – niemals ein echtes eintragen.
Für den Hook-Test muss in der lokalen `supabase/config.toml` der Hook `before_user_created` auf `pg-functions://postgres/freunde/vor_kontoanlage` zeigen.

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
| Wiederanlauf | `rollback/20261205120000_leg01_freunde_zugang_wiederanlauf.sql` | öffnet nach einem Rollback kontrolliert wieder (gleicher Zustand wie nach der Migration) |
| Tests | `tests/leg01-db.test.mjs`, `tests/nachbildung_produktion.sql` | prüfen Migration, Rechte, Hook und Rollback gegen eine **lokale** Supabase (siehe unten) |
| SQL-Tests | `tests/leg01-sql.test.mjs`, `tests/auth_nachbildung.sql` | Migration, Selbstkontrolle, Rollback, Wiederanlauf, `seit` auf einer Wegwerf-Postgres-Instanz (ohne Supabase-Stack) |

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
  - Spalten und Typen von `wiki_pakete`, `wiki_kommentare`, `wiki_seiten` passen zu dem, was die Migration erwartet (`pfad`, `status`, `ist_paket`, `bearbeiter`, `seit`; `art`, `stelle`, `name`, `text`, `erstellt`, `erledigt`; `pfad`, `geprueft`, `offen`, `daten`, `stand`).
  - `seit` (Zeitpunkt der Übernahme): Die neuen RPCs setzen ihn beim Übernehmen auf `now()` und leeren ihn beim Freigeben – wie die alten RPCs laut Nachbildung. Fehlt die Spalte, legt die Migration sie an. Hat sie einen anderen Typ als `timestamptz`/`timestamp` oder bedeutet sie etwas anderes, oder gibt es Trigger auf `wiki_pakete` (z. B. für `aktualisiert`): **melden**.
  - Bestehende Spaltenrechte (Inventar C3) – die Migration entzieht sie mit, die Selbstkontrolle prüft das jetzt ausdrücklich.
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
- Die Selbstkontrolle prüft Tabellen-, Spalten-, Sequenz- und Funktionsrechte, **und** dass das Nötige geht
  (Freunde: SELECT und RPCs; alle: öffentliche View), RLS an und genau eine Lese-Policy je Tabelle.
- Zweimal ausführen geht nicht (bricht sauber ab, weil das Schema `freunde` schon existiert).

> **Reihenfolge ist Sicherheit:** Erst alles schließen, was Konten erzeugen könnte, dann den Hook
> einschalten, dann Discord einrichten – **neue Konten erst ganz zum Schluss erlauben** (Schritt 7).
> Andernfalls könnte zwischendurch ein nicht eingeladenes Discord-Konto ein Konto bekommen
> (Daten sähe es wegen RLS und Live-Prüfung trotzdem nicht). Beim Rückweg umgekehrt.

### 3. Konto-Anlage schließen

Supabase → **Authentication → Sign In / Providers**:
- **„Allow new users to sign up“ aus** (vorerst – wird erst in Schritt 7 geöffnet).
- **E-Mail-Anmeldung aus** (Email provider), **Telefon aus**, **Anonymous sign-ins aus**, **Manual linking aus**.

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

### 5. Auth-Hook einschalten (vor Discord!)

Supabase → **Authentication → Hooks** → **Before User Created** → Typ **Postgres** → Schema `freunde`, Funktion `vor_kontoanlage` → aktivieren.

Ab jetzt bekommt nur ein Discord-Konto, das aktiv auf der Freundesliste steht, überhaupt ein Konto.
Alle anderen sehen auf der Seite „Dieses Discord-Konto ist nicht freigeschaltet“.

Kurzprüfung (SQL Editor): Hook als Auth-Dienst ausführbar, nicht für Besucher:

```sql
select has_function_privilege('supabase_auth_admin', 'freunde.vor_kontoanlage(jsonb)', 'execute') as auth_darf,  -- true
       has_function_privilege('anon', 'freunde.vor_kontoanlage(jsonb)', 'execute')                as anon_darf;  -- false
```

Im Dashboard prüfen, dass der Hook als **aktiv** angezeigt wird. Erst dann weiter.

### 6. Discord-Anmeldung einrichten

1. Discord Developer Portal → **New Application** (Name z. B. „Origins2 Helper Login“) → **OAuth2**.
   - Redirect: `https://<projekt-ref>.supabase.co/auth/v1/callback`
   - Client ID und Client Secret kopieren. Das **Client Secret** gehört nur ins Supabase-Dashboard – nirgends sonst hin (kein Repo, kein Issue, kein Chat).
2. Supabase → **Authentication → Sign In / Providers → Discord**: aktivieren, Client ID und Secret eintragen.
3. Supabase → **Authentication → URL Configuration**:
   - Site URL: `https://society-origins2.github.io/origins2-helper/`
   - Redirect URLs: `https://society-origins2.github.io/origins2-helper/wiki-sammeln/**` und `https://society-origins2.github.io/origins2-helper/uebersetzen/**`
   - Keine fremden Adressen eintragen. Für einen lokalen Test kann vorübergehend `http://localhost:8080/**` dazu – danach wieder entfernen.

Hinweis Datenschutz: Discord übermittelt bei dieser Anmeldung **immer** die E-Mail-Adresse, Supabase speichert sie in `auth.users`. Wir nutzen sie nicht. So steht es auch in der Datenschutzerklärung.

### 7. Neue Konten erlauben (zuletzt)

Erst wenn Schritte 3–6 erledigt sind und der Hook aktiv ist: **Authentication → Sign In / Providers →
„Allow new users to sign up“ an**. Ohne diesen Schalter kann auch ein eingeladener Freund kein Konto bekommen;
wer eines bekommt, entscheidet der Hook.

### 8. Formular-Worker (Cloudflare) – serverseitige Freischaltung

Worker → Settings → Variables and Secrets (alles als **Text**, kein Secret nötig – nichts davon ist geheim):

- `SUPABASE_URL` = `https://<projekt-ref>.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` = der Publishable Key (`sb_publishable_…`) – **nie** der Secret-/Service-Key
- `SUPABASE_LEGACY_HS256` **nicht** setzen, solange das Projekt asymmetrische JWT-Schlüssel nutzt (Dashboard → Project Settings → JWT Keys). Nur falls dort noch der alte HS256-Schlüssel aktiv ist: `1` – dann prüft der Worker solche Tokens beim Auth-Server. Ein JWT-Secret gehört **nie** in den Worker.
- `FRIENDS_OPEN` = `1` – **erst damit nehmen die Freunde-Formulare tatsächlich an.** Das ist die
  serverseitige Freischaltung, unabhängig von den Schaltern auf der Seite. Für den Test in Schritt 9
  nötig; wer noch nicht freischalten will, setzt sie erst direkt vor Schritt 10.

Siehe auch `worker/FORMULARE-ANLEITUNG.md`, Abschnitt 9.

### 9. Test mit einem Freundes-Konto (vor dem Freischalten)

Lokal (eigener Rechner) die Seite mit eingeschalteten Schaltern starten und mit einem eingetragenen Discord-Konto anmelden. Prüfen:

- Anmeldung klappt, oben steht „Angemeldet als <Anzeigename>“.
- Ein **nicht** eingetragenes Discord-Konto wird abgewiesen (und taucht unter Authentication → Users nicht auf).
- Abgemeldet sieht man nur den Fortschritt, **keine Namen**.
- Abmelden in einem zweiten Tab: der erste Tab zeigt nach kurzer Zeit (spätestens bei der nächsten Aktion) keine Freundesdaten mehr.

### 10. Freischalten auf der Seite

Per Pull Request (Merge nur durch die Projektleitung):

- `js/friends-config.js`: `FRIENDS_LOGIN_ENABLED = true`
- `wiki-sammeln/wiki-config.js`: `WIKI_OPEN = true`
- `js/forms-api.js`: `FORMS_API_URL` (falls noch leer) und `FORMS_ENABLED` für `wiki-upload`, `wiki-event`, `wiki-icons`, `translation` auf `true`

## Zurück, falls etwas nicht stimmt

Umgekehrte Reihenfolge – zuerst alles, was neue Konten oder Sendungen ermöglicht:

1. Seite: `FRIENDS_LOGIN_ENABLED = false` und `WIKI_OPEN = false` → keine Verbindung mehr zu Supabase.
2. Worker: `FRIENDS_OPEN` entfernen → Freundes-Formulare antworten `503 not_open` (ohne Token-Prüfung).
3. Dashboard: **„Allow new users to sign up“ aus** und Discord-Provider aus.
4. Dashboard: **erst danach** den Hook ausschalten (Authentication → Hooks). Wer den Hook zuerst ausschaltet, öffnet sonst die Kontoanlage für jedes Discord-Konto.
5. SQL Editor: `rollback/20261205120000_leg01_freunde_zugang_rollback.sql` – schließt alles (keine Rechte für `anon`/`authenticated`, keine Policies, keine öffentliche View), **ohne** den alten öffentlichen Zustand herzustellen. Daten, Freundesliste und Funktionen bleiben erhalten. Bricht ab, wenn die Phase-2-Migration gar nicht eingespielt war.

Der alte, öffentliche Zustand wird bewusst **nicht** wiederhergestellt (Entscheidung LEG-01).

### Wieder öffnen nach einem Rollback

**Nicht** die Migration erneut einspielen (sie bricht ab). Stattdessen:

1. SQL Editor: `rollback/20261205120000_leg01_freunde_zugang_wiederanlauf.sql`. Läuft nur, wenn die Migration
   eingespielt war, alle Funktionen mit den erwarteten Signaturen da sind und der Zugang wirklich
   geschlossen ist (sonst Abbruch ohne Änderung). Stellt Policies, öffentliche View und Rechte wie nach der
   Migration her und endet mit derselben Selbstkontrolle (`LEG-01 Phase 2: Wiederanlauf ok, Selbstkontrolle ok.`).
2. Danach die Schritte **5 → 6 → 7 → 8 (`FRIENDS_OPEN`) → 9 → 10** in dieser Reihenfolge.

## Tests gegen eine lokale Supabase (für Entwickler)

Nichts davon berührt das echte Projekt.

```bash
supabase start
```

```bash
SB_LOCAL_DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres SB_LOCAL_API=http://127.0.0.1:54321 SB_LOCAL_PUBLISHABLE_KEY=<lokaler publishable key aus "supabase status"> SB_LOCAL_JWT_SECRET=<lokales JWT-Secret aus "supabase status"> npm run test:db
```

Ohne Supabase-Stack, nur mit installiertem Postgres (`initdb`/`pg_ctl`), läuft `npm run test:sql`: eine frische,
markierte Wegwerf-Instanz nur über Unix-Socket, die danach gelöscht wird.

Ohne diese Variablen überspringt `npm run test:db` alle Tests; zeigen sie nicht auf `127.0.0.1`/`localhost`, bricht der Test ab. Das lokale JWT-Secret ist ein öffentlich bekannter Testwert der lokalen Umgebung – niemals ein echtes eintragen.
Für den Hook-Test muss in der lokalen `supabase/config.toml` der Hook `before_user_created` auf `pg-functions://postgres/freunde/vor_kontoanlage` zeigen.

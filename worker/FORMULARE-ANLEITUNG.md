# Formular-Worker einrichten (Schritt für Schritt)

Alle Formulare der Seite schicken ihre Daten **nicht mehr direkt an Discord**, sondern an einen eigenen kleinen Cloudflare Worker (`worker/forms-worker.js`). Nur der Worker kennt die Discord-Webhooks – als **Secret**, das niemand auf der Webseite oder bei GitHub sehen kann.

Betroffen sind:

| Formular | Seite | Secret im Worker |
|---|---|---|
| Bugs & Ideen | Hauptseite | `WEBHOOK_FEEDBACK` |
| Helfer-Bewerbung | Hauptseite → Team | `WEBHOOK_HELPER` |
| Promoter-Bewerbung | Hauptseite → Promoter | `WEBHOOK_PROMOTER` |
| Screenshots, Paket übernehmen/freigeben, Kommentare, Antworten, Icon-Namen | `wiki-sammeln/` | `WEBHOOK_WIKI` (leer = `WEBHOOK_FEEDBACK`) |
| Item-Namen senden | `uebersetzen/` | `WEBHOOK_TRANSLATION` (leer = `WEBHOOK_FEEDBACK`) |

Solange der Worker nicht eingetragen ist, zeigen alle Formulare wie bisher „gleich startklar“.

**Kosten:** keine. Der kostenlose Workers-Tarif reicht (aktuell 100.000 Anfragen pro Tag). Es wird keine Kreditkarte und kein Bezahl-Add-on gebraucht. Die Grenzen der Gratis-Tarife ändern sich manchmal – ab und zu bei Cloudflare nachsehen.

> **Wichtig:** Webhook-URLs **nie** in eine Datei der Seite, in einen Chat, in ein Issue oder nach GitHub schreiben. Sie gehören nur in Schritt 3 als „Secret“ in den Worker.

---

## 1. Neue Discord-Webhooks anlegen

Die alten Webhooks standen öffentlich im Code und müssen gelöscht sein (Discord → Servereinstellungen → Integrationen → Webhooks).

1. Für jeden Kanal einen **neuen** Webhook anlegen: Kanal → Kanal bearbeiten → Integrationen → Webhooks → Neuer Webhook.
2. Name z. B. „Origins2 Helper“. URL mit „Webhook-URL kopieren“ holen – **direkt** in Schritt 3 einfügen, nirgendwo zwischenspeichern.

Mindestens nötig ist der Webhook für **Bugs & Ideen**. Die anderen sind optional (siehe Tabelle oben).

## 2. Worker anlegen

1. Auf cloudflare.com anmelden (gleiches kostenloses Konto wie für den Chat-Worker ist in Ordnung).
2. **Workers & Pages** → **Create** → **Create Worker**.
3. Name: `origins2-forms` → **Deploy**.
4. **Edit code**: den Beispielcode komplett löschen und den **gesamten Inhalt von `worker/forms-worker.js`** einfügen → **Deploy**.

## 3. Secrets und Einstellungen eintragen

Beim Worker: **Settings** → **Variables and Secrets** → **Add**.

| Typ | Name | Wert |
|---|---|---|
| **Secret** | `WEBHOOK_FEEDBACK` | Webhook-URL „Bugs & Ideen“ |
| **Secret** | `WEBHOOK_HELPER` | Webhook-URL „Helfer-Bewerbungen“ |
| **Secret** | `WEBHOOK_PROMOTER` | Webhook-URL „Promoter-Bewerbungen“ |
| **Secret** | `WEBHOOK_WIKI` | optional: eigener Kanal für die Wiki-Sammelstelle |
| **Secret** | `WEBHOOK_TRANSLATION` | optional: eigener Kanal für Übersetzungen |
| Text | `ALLOWED_ORIGINS` | `https://society-origins2.github.io` |
| **Secret** | `TURNSTILE_SECRET` | Secret-Key von Cloudflare Turnstile (siehe Schritt 7) – Pflicht, damit Feedback annimmt |

- Bei Secrets unbedingt den Typ **Secret** wählen (nicht „Text“) – dann ist der Wert nach dem Speichern nicht mehr lesbar.
- Fehlt ein Secret für ein Formular, antwortet der Worker „nicht eingerichtet“ und das Formular zeigt „gleich startklar“.
- Zum lokalen Testen kann `ALLOWED_ORIGINS` mit Komma ergänzt werden, z. B. `https://society-origins2.github.io,http://localhost:8080`.

## 4. Kurztest des Workers

Im Browser `https://origins2-forms.<dein-name>.workers.dev/health` öffnen → es muss `{"ok":true}` erscheinen.

## 5. Worker mit der Seite verbinden

> **Erst wenn der Schutz steht:** Die Worker-Adresse erst eintragen, wenn Turnstile eingerichtet ist (Schritt 7) **und** die Datenschutzerklärung Turnstile und den Worker erwähnt (Aufgabe LEG-01). Bis dahin bleiben die Formulare bewusst bei „gleich startklar“. Am einfachsten kommen Worker-Adresse und Turnstile-Site-Key im **selben** kleinen PR.

1. Die Worker-Adresse (endet auf `.workers.dev`) in **`js/forms-api.js`** bei `FORMS_API_URL` eintragen (in Anführungszeichen, ohne `/` am Ende).
2. In `index.html`, `wiki-sammeln/index.html` und `uebersetzen/index.html` die `?v=`-Nummer von `forms-api.js` hochzählen.
3. Wie gewohnt über Branch und Pull Request hochladen; nach dem Merge ist es live.

Die Worker-Adresse ist **kein Geheimnis** – sie darf im Code stehen. Geheim sind nur die Webhooks.

## 6. Test auf der echten Seite

Je Formular eine Testsendung schicken und im Discord-Kanal prüfen. Wer direkt nach dem Öffnen absendet, wartet ein paar Sekunden länger (Mindest-Ausfüllzeit): Die Seite wartet von selbst und sendet dann – es geht nichts verloren.

Zusätzlich einmal 10 große Screenshots über die Wiki-Sammelstelle schicken und unter **Logs** des Workers prüfen, ob Fehler wegen Rechenzeit („CPU time limit“) auftauchen.

## 7. Bot-Schutz Cloudflare Turnstile einrichten (vor der Freigabe, siehe Schritt 5)

Turnstile ist Cloudflares kostenloser, meist unsichtbarer Captcha-Ersatz. Er ist **die eigentliche Abwehr gegen Skripte**; Origin-Prüfung und Mindest-Ausfüllzeit allein lassen sich von einem Skript nachmachen.

**Vorher klären:**
- Bei Cloudflare nachsehen, dass Turnstile für euer Konto **kostenlos** ist (Stand der Entwicklung: im Free-Tarif enthalten). **Keine** kostenpflichtige Variante („Enterprise“) wählen.
- Turnstile sendet Daten an Cloudflare (u. a. IP-Adresse und Browser-Merkmale). Bevor es eingeschaltet wird, muss die **Datenschutzerklärung** das erwähnen (Aufgabe LEG-01 im HQ). Ohne diesen Text Turnstile **nicht** einschalten.

**Einrichten:**
1. Cloudflare → **Turnstile** → **Add widget**. Name z. B. „Origins2 Formulare“, Hostname `society-origins2.github.io`, Widget-Modus **Managed** (bzw. „Invisible“, falls angeboten).
2. Den **Secret Key** im Worker als **Secret** `TURNSTILE_SECRET` eintragen (Schritt 3).
3. Den **Site Key** in `js/forms-api.js` bei `FORMS_TURNSTILE_SITEKEY` eintragen – zusammen mit der Worker-Adresse aus Schritt 5 im selben PR – und die `?v=`-Nummer von `forms-api.js` in `index.html`, `wiki-sammeln/index.html` und `uebersetzen/index.html` hochzählen.
4. **Reihenfolge beachten:** Ist `TURNSTILE_SECRET` gesetzt, lehnt der Worker **jede** Sendung ohne gültiges Token ab (alle Formulare). Das Secret darum schon vor dem Merge setzen (dann gibt es nie einen Moment ohne Schutz); bis zum Merge zeigt die Seite ohnehin „gleich startklar“. Zum Abschalten des Schutzes das Secret löschen.
5. Der Worker akzeptiert ein Token nur, wenn Cloudflare bestätigt, dass es **auf eurer Seite** (Hostname aus `ALLOWED_ORIGINS`, z. B. `society-origins2.github.io`) und für die Aktion `forms` ausgestellt wurde. Ändert sich die Adresse der Seite, `ALLOWED_ORIGINS` und die Hostnamen des Widgets anpassen.

Der Site-Key ist **kein Geheimnis** (steht im Code), der Secret-Key schon. Für lokale Tests stellt Cloudflare eigene Test-Schlüssel bereit (in der Turnstile-Dokumentation unter „Testing“).

Merkt Cloudflare bei einem Besucher etwas, erscheint unten auf der Seite kurz ein kleines Prüffeld. Schlägt die Prüfung fehl, zeigt das Formular „Die Sicherheitsprüfung hat nicht geklappt – bitte noch einmal senden.“

---

## 8. Stand „nur auf Einladung“ (LEG-01, Phase 1)
Projektleitungsentscheidung vom 2026-12-05: Helfer und Promoter sind ausschließlich persönlich eingeladene Freunde.
- **Bewerbungen** (`promoter`, `helper`) sind im Worker abgeschaltet: Antwort `404 {"error":"disabled"}`, ohne den Inhalt zu lesen. Der Code bleibt für später. Die Secrets `WEBHOOK_HELPER` und `WEBHOOK_PROMOTER` können bei Cloudflare gelöscht werden.
- **Wiki-Sammelstelle und Übersetzer** (`wiki-upload`, `wiki-event`, `wiki-icons`, `translation`) bleiben bis zur Anmeldung (Phase 2) geschlossen: `503 {"error":"not_open"}`.
- **Bug-/Ideenmeldungen** nimmt der Worker nur an, wenn die Text-Variable `FEEDBACK_OPEN` genau `1` ist. Ohne sie antwortet er mit `503 not_open`. Zusätzlich muss `TURNSTILE_SECRET` gesetzt sein – sonst antwortet er `503 not_configured` (öffentlich nie ohne serverseitigen Bot-Schutz). **Erst setzen, wenn LEG-01 rechtlich geklärt und freigegeben ist.** Auf der Seite muss zusätzlich `FORMS_ENABLED.feedback = true` in `js/forms-api.js` stehen.
- Auf der Seite steuern `FORMS_ENABLED` (je Formular) und `APPLICATIONS_ENABLED` (Bewerbungs-Knöpfe) in `js/forms-api.js`, was sendet bzw. sichtbar ist. Standard: alles aus.

## 9. Anmeldung der Freunde (LEG-01, Phase 2)
Wiki-Sammelstelle und Übersetzer sind nur für angemeldete Freunde (Discord-Login über Supabase). Die Formulare `wiki-upload`, `wiki-event`, `wiki-icons` und `translation` nimmt der Worker nur mit gültigem Zugriffstoken eines Freundes an:
- **Einstellungen (Text, kein Secret):** `SUPABASE_URL` (`https://<projekt-ref>.supabase.co`) und `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`). Fehlt eins davon, antworten diese Formulare mit `503 not_open`. Niemals einen Secret-/Service-Key oder ein JWT-Secret eintragen.
- **Freischaltung:** `FRIENDS_OPEN = 1` (Text). Erst damit nehmen diese vier Formulare überhaupt an – unabhängig von den Schaltern auf der Seite. Das ist die **tatsächliche serverseitige Freischaltung**; ohne den Wert antwortet der Worker `503 not_open`, bevor er Tokens prüft oder etwas liest.
- **Prüfung je Sendung:** Signatur des Tokens mit dem öffentlichen Schlüssel des Projekts (JWKS, ES256/RS256), Aussteller, Zielgruppe, Rolle, Ablaufzeit; danach fragt der Worker mit dem Token des Nutzers `freund_profil` ab. Nur wer **jetzt** aktiv auf der Freundesliste steht, kommt durch. Ist Supabase nicht erreichbar: `503 auth_unavailable` (im Zweifel abgelehnt).
- **Name:** kommt aus der Freundesliste, nicht aus dem Formular. Ein mitgeschicktes Feld `who` wird abgelehnt (`400 unexpected_field`). Diese Discord-Nachrichten tragen den Hinweis **„Name aus der Freundesliste (angemeldet)“**.
- **Ereignisse** (Paket übernommen/freigegeben, Kommentar, Antwort) meldet die Seite selbst; der Worker gleicht sie **nicht** mit der Datenbank ab. Ihre Nachrichten tragen deshalb zusätzlich „Ereignis von der Seite gemeldet – nicht mit der Datenbank abgeglichen“. Maßgeblich ist immer der Stand in der Datenbank.
- **Turnstile** entfällt für angemeldete Freunde; die Bremse zählt je Konto statt je IP.
- **Frühe Anmelde-Bremse:** Vor der Token-Prüfung zählt der Worker Anmeldeversuche (60 je IP und Minute, 600 je Instanz und Minute). Massenhaft ungültige Tokens erreichen Supabase so nur begrenzt. Gleichzeitige Abrufe der öffentlichen Schlüssel (JWKS) werden zu einem zusammengefasst.
- `SUPABASE_LEGACY_HS256 = 1` nur, falls das Projekt noch den alten HS256-Schlüssel nutzt: Dann prüft der Worker solche Tokens beim Auth-Server (`/auth/v1/user`), ohne Secret.
- Tokens werden nicht geloggt und nicht weitergegeben.

Die Schritte in Supabase (Migration, Discord, Hook, Freundesliste) stehen in `supabase/README.md`.

## Schutz gegen Spam und Missbrauch (was der Worker tut)

- **Nur eure Seite – im Browser:** Anfragen mit fremdem `Origin` werden abgelehnt (`ALLOWED_ORIGINS`). Das hält fremde Webseiten ab, ist aber **keine Anmeldung**: Ein Skript außerhalb des Browsers kann den Origin fälschen.
- **Turnstile (Schritt 7):** jede Sendung braucht ein frisches, nur einmal gültiges Token, das der Worker bei Cloudflare prüft – inklusive Hostname eurer Seite und Aktion `forms`. Ist Cloudflare nicht erreichbar, wird im Zweifel abgelehnt. Mehrere Sendungen gleichzeitig (z. B. Wiki-Upload in Teilen) holen ihre Tokens nacheinander; hängt die Prüfung, bekommt der Besucher nach spätestens einer Minute eine Meldung.
- **Bot-Fallen:** unsichtbares Feld (Honeypot) → Bots bekommen „ok“, es wird nichts gesendet. **Mindest-Ausfüllzeit** (2–5 Sekunden) → der Worker antwortet ehrlich „zu schnell“ mit Wartezeit; die Seite wartet und sendet selbst erneut. Die Zeit misst der Browser – auch das ist **keine Sicherheitsgrenze**, nur ein Filter gegen einfache Bots.
- **Bremse je Besucher:** z. B. 3 Feedbacks / 2 Bewerbungen pro 10 Minuten und IP, dazu eine Obergrenze pro Minute. Die Zähler gelten **je Worker-Instanz** (siehe unten) – sie bremsen, garantieren aber keine feste Grenze.
- **Größengrenze beim Einlesen:** Der Worker liest höchstens 11 MB pro Anfrage und bricht größere ab (auch wenn die Größenangabe der Anfrage fehlt oder falsch ist).
- **Nur erwartete Felder:** Jedes Formular hat eine feste Liste erlaubter Felder; unbekannte oder doppelte Felder, Dateien an falscher Stelle und zu viele Teile werden abgelehnt.
- **Prüfung aller Felder:** Pflichtfelder, Längen, erlaubte Auswahlwerte, gültige Links, Einwilligung.
- **Prüfung der Dateien:** nur Bilder mit passender Datei-Signatur (PNG, JPG, GIF, WebP – erkannt an den ersten Bytes, nicht an der Endung), höchstens 8 MB pro Bild, 10 Bilder / 10 MB pro Sendung. Dateinamen vergibt der Worker selbst. Die Signatur-Prüfung ist **keine vollständige Bildprüfung** – eine Datei kann mit Bild-Kopf beginnen und danach anderes enthalten. Discord zeigt sie dann nur nicht als Bild an; Anhänge aus den Kanälen trotzdem nicht ungeprüft weiterverwenden.
- **Keine Pings:** `@everyone`, `@here` und Erwähnungen werden entschärft, Discord-Erwähnungen sind abgeschaltet.
- **Nachricht baut der Worker:** Die Seite schickt nur Formularfelder; Aufbau, Titel und Felder der Discord-Nachricht legt der Worker fest, Felder sind in der Länge begrenzt. **Inhalte bleiben aber Nutzereingaben:** In Freitexten (Feedback, Kommentare, Antworten, „Über mich“) und im Kanal-Link der Promoter-Bewerbung können weiterhin beliebige Texte und Links stehen. Links aus Formularen deshalb nicht ungeprüft anklicken.

### Optional: stärkere Bremse über alle Worker-Instanzen

Die eingebaute Bremse zählt pro Worker-Instanz; Cloudflare startet bei viel Verkehr und an verschiedenen Standorten mehrere Instanzen, und eine Instanz kann jederzeit neu starten (Zähler auf null). Für eine gemeinsame Grenze kann die Cloudflare-Bindung **Rate Limiting** mit dem Namen `RATE_LIMITER` hinzugefügt werden (nur, wenn sie im kostenlosen Tarif angeboten wird – vorher bei Cloudflare prüfen, **nichts Kostenpflichtiges** aktivieren). Mit Wrangler sieht das so aus:

```toml
[[ratelimits]]
name = "RATE_LIMITER"
namespace_id = "1001"
simple = { limit = 10, period = 60 }
```

Ohne diese Bindung funktioniert alles weiter – dann gilt nur die eingebaute Bremse. Auch die Bindung zählt laut Cloudflare je Standort und ist nicht exakt („best effort“).

### Was tun bei Spam?

1. Betroffenen Webhook in Discord löschen und neu anlegen.
2. Nur das Secret im Worker ersetzen (Schritt 3). **Am Code der Seite muss nichts geändert werden.**

## Grenzen und bekannte Punkte

- **Rechenzeit:** Der kostenlose Tarif erlaubt pro Anfrage nur wenig CPU-Zeit (aktuell 10 ms). Das Weiterreichen von Bildern ist dafür ausgelegt, sollte aber nach der Einrichtung einmal mit 10 großen Screenshots in der Wiki-Sammelstelle getestet werden. Fehlermeldungen stehen im Worker unter **Logs**.
- **Meldungen der Wiki-Sammelstelle** (Paket übernommen/freigegeben, Kommentar, Antwort): Der Name ist geprüft (Freundesliste), aber der Worker prüft nicht, ob die Aktion in Supabase wirklich stattgefunden hat. Maßgeblich ist immer der Stand in der Datenbank. Ohne Anmeldung (alte Bausteine) tragen Nachrichten den Hinweis **„Angabe aus dem Formular – nicht mit der Datenbank abgeglichen“**.
- **Kein Ersatz für Anmeldung:** Origin, Mindestzeit und Rate-Limit sind Hürden, keine Zugangskontrolle. Mit Turnstile wird automatisierter Missbrauch deutlich schwerer; ganz ausschließen lässt er sich bei öffentlichen Formularen nie. Bei Spam: Webhook tauschen (oben).

## Tests

Für Entwickler: `npm test` prüft den Worker mit **simulierten** Webhooks und simulierter Turnstile-Prüfung (es geht nichts an Discord oder Cloudflare). `npm run test:e2e` füllt zusätzlich alle echten Formulare im Headless-Browser aus – einmal ohne und einmal mit (simuliertem) Turnstile; Supabase wird dabei nur im Browser simuliert (braucht Playwright). `tests/friends-e2e.test.mjs` spielt die Discord-Anmeldung (PKCE), abgelehnte Konten, Abmelden und alle Freundes-Formulare gegen den echten Worker mit echter Token-Prüfung durch – Schlüssel, JWKS, Supabase und Discord sind simuliert. `tests/site-config.test.mjs` prüft, dass keine Geheimnisse in der Seite stehen und supabase-js lokal mit Prüfsumme eingebunden ist. `npm run test:db` prüft Migration, Hook und Rollback gegen eine lokale Supabase (siehe `supabase/README.md`).

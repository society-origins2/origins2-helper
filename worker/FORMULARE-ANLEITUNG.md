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

- Bei Secrets unbedingt den Typ **Secret** wählen (nicht „Text“) – dann ist der Wert nach dem Speichern nicht mehr lesbar.
- Fehlt ein Secret für ein Formular, antwortet der Worker „nicht eingerichtet“ und das Formular zeigt „gleich startklar“.
- Zum lokalen Testen kann `ALLOWED_ORIGINS` mit Komma ergänzt werden, z. B. `https://society-origins2.github.io,http://localhost:8080`.

## 4. Kurztest des Workers

Im Browser `https://origins2-forms.<dein-name>.workers.dev/health` öffnen → es muss `{"ok":true}` erscheinen.

## 5. Worker mit der Seite verbinden

1. Die Worker-Adresse (endet auf `.workers.dev`) in **`js/forms-api.js`** bei `FORMS_API_URL` eintragen (in Anführungszeichen, ohne `/` am Ende).
2. In `index.html`, `wiki-sammeln/index.html` und `uebersetzen/index.html` die `?v=`-Nummer von `forms-api.js` hochzählen.
3. Wie gewohnt über Branch und Pull Request hochladen; nach dem Merge ist es live.

Die Worker-Adresse ist **kein Geheimnis** – sie darf im Code stehen. Geheim sind nur die Webhooks.

## 6. Test auf der echten Seite

Je Formular eine Testsendung schicken und im Discord-Kanal prüfen. Ein Absenden direkt nach dem Öffnen wird absichtlich still verworfen (Bot-Schutz) – also ein paar Sekunden ausfüllen wie ein Mensch.

---

## Schutz gegen Spam und Missbrauch (was der Worker tut)

- **Nur eure Seite darf senden:** Anfragen anderer Seiten werden abgelehnt (`ALLOWED_ORIGINS`).
- **Bot-Fallen:** unsichtbares Feld (Honeypot) und Mindest-Ausfüllzeit (3–5 Sekunden). Bots bekommen „ok“ zurück, es wird aber nichts gesendet.
- **Bremse je Besucher:** z. B. 3 Feedbacks / 2 Bewerbungen pro 10 Minuten und IP, dazu eine Obergrenze pro Minute für alle zusammen.
- **Prüfung aller Felder:** Pflichtfelder, Längen, erlaubte Auswahlwerte, gültige Links, Einwilligung.
- **Prüfung der Dateien:** nur echte Bilder (PNG, JPG, GIF, WebP – erkannt am Dateiinhalt, nicht an der Endung), höchstens 8 MB pro Bild, 10 Bilder / 10 MB pro Sendung. Dateinamen vergibt der Worker selbst.
- **Keine Pings:** `@everyone`, `@here` und Erwähnungen werden entschärft, Discord-Erwähnungen sind abgeschaltet.
- **Nachricht baut der Worker:** Die Seite schickt nur Formularfelder; das Aussehen der Discord-Nachricht legt der Worker fest. Fremde können also keine beliebigen Nachrichten oder Links in eure Kanäle schreiben.

### Optional: stärkere Bremse über alle Worker-Instanzen

Die eingebaute Bremse zählt pro Worker-Instanz; Cloudflare startet bei viel Verkehr mehrere Instanzen. Für eine gemeinsame Grenze kann die Cloudflare-Bindung **Rate Limiting** mit dem Namen `RATE_LIMITER` hinzugefügt werden (nur, wenn sie im kostenlosen Tarif angeboten wird – vorher bei Cloudflare prüfen, **nichts Kostenpflichtiges** aktivieren). Mit Wrangler sieht das so aus:

```toml
[[ratelimits]]
name = "RATE_LIMITER"
namespace_id = "1001"
simple = { limit = 10, period = 60 }
```

Ohne diese Bindung funktioniert alles weiter – dann gilt nur die eingebaute Bremse.

### Was tun bei Spam?

1. Betroffenen Webhook in Discord löschen und neu anlegen.
2. Nur das Secret im Worker ersetzen (Schritt 3). **Am Code der Seite muss nichts geändert werden.**

## Grenzen und bekannte Punkte

- **Rechenzeit:** Der kostenlose Tarif erlaubt pro Anfrage nur wenig CPU-Zeit (aktuell 10 ms). Das Weiterreichen von Bildern ist dafür ausgelegt, sollte aber nach der Einrichtung einmal mit 10 großen Screenshots in der Wiki-Sammelstelle getestet werden. Fehlermeldungen stehen im Worker unter **Logs**.
- **Paket-Meldungen der Wiki-Sammelstelle:** Der Worker kann nicht prüfen, ob ein Paket in Supabase wirklich übernommen wurde – er begrenzt nur, wie oft gemeldet wird.
- **Weiterer Schutz (später, kostenlos):** Cloudflare Turnstile (unsichtbares Captcha) könnte ergänzt werden, falls trotz allem Spam ankommt.

## Tests

Für Entwickler: `npm test` prüft den Worker mit **simulierten** Webhooks (es geht nichts an Discord). `npm run test:e2e` füllt zusätzlich die echten Formulare im Headless-Browser aus (braucht Playwright).

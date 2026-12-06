# Seiten-Tests (DEV-01b)

Ergänzen die Formular-Tests (`npm test`, `npm run test:e2e`). Laufen komplett lokal:
kein Netz, keine Supabase-, Discord- oder Zähleraufrufe.

| Datei | Prüft | Dauer |
|---|---|---|
| `upp.test.mjs` | Upp-Daten vollständig/verknüpft; Simulation: Mindestkosten, Pity (exakte Versuchszahl bei Dauerpech = Ziel erreicht), Erwartungswert einer Stufe, Herabstufung, Enigma-Alternative | < 1 s |
| `fish-solver.test.mjs` | Fischpuzzle: Truhen-Grenzen, Platzierungen, Grenzfälle, erlaubte Züge (60 Zufallsbretter), Plausibilität FISH_OPEN; FISH_AFTER1 gegen exakte Rechnung: **nur die erste Brettlage** (Standard: Form 1, mit `FISH_EXACT_ALL=1`: Formen 1–6) – kein Vollabgleich der Tabelle | ca. 10 s / 1 min |
| `calendar-boss.test.mjs` | Eventkalender (Daten, 28-Tage-Rhythmus, Puzzle-Termine Dez. 2026 laut Daten, Zeitraumfilter **und Sortierung**) und Boss-Timer-Raster | < 1 s |
| `i18n.test.mjs` | DE/EN-Schlüssel gleich, gleiche Platzhalter, keine leeren Texte; fehlende Schlüssel für `data-i18n` der **Hauptseite** und statische `t("…")`-Aufrufe in `js/`. Nicht erfasst: dynamisch zusammengesetzte Schlüssel, Unterseiten mit eigenen Texten (Sammelstelle, Übersetzer) | < 1 s |
| `icon-loader.test.mjs` | Nachlader der Icon-Daten mit DOM-/Timer-Attrappen: einmaliges Laden, parallele Klicks, Zeitlimit + verspäteter Erfolg ohne zweites Skript, Netzfehler + Wiederholung, Skript ohne Daten, doppelte Ausführung, gemischte Cache-Stände | < 1 s |
| `smoke-e2e.test.mjs` | Headless-Browser: alle Ansichten bei 1440/390/320 px (DE); Mobil-Matrix 320/359/360/375/390 px × DE/EN für Upp, Skilltree, Kalender, Übersetzer; lange Itemnamen; Mini-Fenster (upp, skill, fish, boss, dock, ref × DE/EN); Navigation; Sprache; Suche; PNG-Export Upp + Skilltree mit Prüfung von PNG-Signatur, Breite und gezeichnetem Icon – mit nachgeladenen Icon-Daten und mit blockierten (Rückfall auf Bilddateien) | ca. 90 s |
| `qa-fixes.test.mjs` | Regressionen zu den QA-Funktionsbefunden (HQ #9): Preisparser (DE/EN-Trenner, Suffixe, Ungültiges → 0, sichere Ganzzahl), verlustfreies Preisfeld, gespeicherte Zustände mit falschem Typ, `?lang=` beim Sprachwechsel, Fischpuzzle (kalter = warmer Cache, späte Antwort nach Abbrechen, Rechenfehler, Worker-Zeitlimit, `postMessage`-Fehler), Boss-Alarm bei verzögertem Takt / Ruhezustand / zwei Fenstern, künftige Dauer-Events | ca. 2 s |
| `qa-fixes-e2e.test.mjs` | Headless-Browser zu denselben Befunden: beschädigter Speicher, Startfehler eines Tools isoliert, Sprachwechsel + Neuladen, geteilter Upp-Link überschreibt Enigma-Auswahl, exaktes Preisfeld, Skilltree-PNG-Schnappschuss bei Auswahlwechsel während des Ladens | ca. 20 s |
| `release-matrix-e2e.test.mjs` | Release-Matrix v0.10 (REL-02): Übersetzer DE/EN/RO/TR × 1280/360 px (Hinweise ohne Ein-Klick-Versprechen, Senden gesperrt ohne Anfrage, Datei-Download, Eingabe nach Neuladen), Fischpuzzle mit echtem Worker (1440 px DE, 390 px EN: Vorschlag, Zug, Neuladen, Rückgängig, Zurücksetzen), Bosstimer mit simulierter Uhr + Glocke nach Neuladen, Einstellungen nach Neuladen (Weihnachtsmodus, Kalenderansicht, Sprache), Direktlinks auf alle Ansichten DE/EN | ca. 60 s |

```bash
node --test tests/site/upp.test.mjs tests/site/fish-solver.test.mjs tests/site/calendar-boss.test.mjs tests/site/i18n.test.mjs tests/site/icon-loader.test.mjs
node --test tests/site/smoke-e2e.test.mjs
```

Ohne Playwright werden die Browser-Tests **übersprungen** (nicht bestanden) – vor einem Release prüfen, dass sie wirklich gelaufen sind (`# skipped 0`).
Nach LEG-01 Phase 2 (Website-PR #6) liegt der Übersetzer hinter dem Freundes-Login; der Such-Test wird dann übersprungen. Ein Test mit simuliertem Login gehört zu #6 (`tests/friends-e2e.test.mjs`).

Die Tests prüfen Logik und Datenkonsistenz – **nicht**, ob Spielwerte stimmen (DATA-01).
Seit dem Release-Kandidaten (REL-02) sind alle Seiten-Tests in `package.json` registriert: die schnellen in `npm test`, die Browser-Tests in `npm run test:e2e`.

### QA-Pipeline (GitHub Actions, `.github/workflows/qa.yml`)
Läuft automatisch für jeden Pull Request – geprüft wird genau der Head-Commit – und manuell („Run workflow“, Eingabe `ref` = Branch, Tag oder Commit). Nur Tests, kein Deployment, keine Secrets, Leserechte.
- Abhängigkeiten exakt nach `package-lock.json` (`npm ci`), Chromium passend zur Playwright-Version.
- `npm test` und `npm run test:e2e`; Berichte (TAP, JUnit) als Artefakt `qa-berichte-<commit>`.
- `tests/ci-check.mjs` lässt den Lauf scheitern bei Fehlern, **übersprungenen** Tests, widersprüchlichen Zählern, Abweichung vom Test-Inventar `tests/ci-inventory.json` (fehlende, zusätzliche oder ausgetauschte Tests) oder wenn der geprüfte Commit nicht der PR-Head ist; die Zusammenfassung nennt den Commit samt Node-, Playwright- und Chromium-Version.
- Neue oder umbenannte Tests: Inventar neu schreiben mit `node tests/ci-check.mjs --write-inventory unit=<unit.tap> e2e=<e2e.tap>` (nur bei grünem Lauf); die Änderung ist im Diff sichtbar.
- Schlägt ein Browsertest fehl: Screenshot + Playwright-Trace je Test im Artefakt `e2e-fehler-<commit>` (`tests/e2e-artifacts.mjs`, lokal mit `E2E_ARTIFACTS=<Ordner>`). Trace ansehen: `npx playwright show-trace <datei>.zip`.
- Kostenlos: öffentliches Repository, Standard-Runner; Artefakte 14 Tage.

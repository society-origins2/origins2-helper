# Seiten-Tests (DEV-01b)

Ergänzen die Formular-Tests (`npm test`, `npm run test:e2e`). Laufen komplett lokal:
kein Netz, keine Supabase-, Discord- oder Zähleraufrufe.

| Datei | Prüft | Dauer |
|---|---|---|
| `upp.test.mjs` | Upp-Daten vollständig/verknüpft, Simulation (Mindestkosten, Pity, Erwartungswert, Herabstufung, Enigma-Alternative) | < 1 s |
| `fish-solver.test.mjs` | Fischpuzzle: Truhen-Grenzen, Platzierungen, Grenzfälle, erlaubte Züge, Tabellen gegen exakte Rechnung (Stichprobe) | ca. 10 s |
| `calendar-boss.test.mjs` | Eventkalender (28-Tage-Rhythmus, Puzzle-Termine Dez. 2026 laut Daten) und Boss-Timer-Raster | < 1 s |
| `i18n.test.mjs` | DE/EN vollständig, gleiche Platzhalter, keine fehlenden Schlüssel in HTML/JS | < 1 s |
| `smoke-e2e.test.mjs` | Headless-Browser: alle Ansichten bei 1440/390/320 px ohne JS-Fehler und Überlauf, Navigation, Sprache, Suche, PNG-Download mit nachgeladenen Icons | ca. 30 s |

```bash
node --test tests/site/upp.test.mjs tests/site/fish-solver.test.mjs tests/site/calendar-boss.test.mjs tests/site/i18n.test.mjs
node --test tests/site/smoke-e2e.test.mjs
```

Vollständiger (langsamer, ca. 1 min) Abgleich der Fischpuzzle-Tabelle: `FISH_EXACT_ALL=1` voranstellen.

Die Tests prüfen Logik und Datenkonsistenz – **nicht**, ob Spielwerte stimmen (DATA-01).
Die Einträge in `package.json` folgen, sobald die offenen LEG-01-PRs gemergt sind
(dort wird `package.json` ebenfalls geändert; so entstehen keine Merge-Konflikte).

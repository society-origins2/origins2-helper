// Release-Kandidat (REL-02): geschlossene Zugänge, Cache-Versionen, Changelog-Entwurf.
// Prüft nur Dateien im Repository, kein Netz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, normalize } from "node:path";
import vm from "node:vm";

const ROOT = new URL("..", import.meta.url).pathname;
const read = f => readFileSync(join(ROOT, f), "utf8");
const constOf = (src, name) => vm.runInNewContext(src + `\n;(${name})`, { Date, document: undefined, window: undefined });

test("alle Zugänge bleiben geschlossen (Formulare, Bewerbungen, Sammelstelle)", () => {
  const forms = read("js/forms-api.js");
  // #3 (Worker-URL/Site-Key) ist bewusst nicht integriert – Anbindung erst nach eigener Freigabe neu aufsetzen
  assert.match(forms, /^const FORMS_API_URL = "";$/m);
  assert.match(forms, /^const FORMS_TURNSTILE_SITEKEY = "";$/m);
  const enabled = constOf(forms.match(/const FORMS_ENABLED = \{[^}]*\};/)[0], "FORMS_ENABLED");
  assert.ok(Object.keys(enabled).length > 0);
  for (const [k, v] of Object.entries(enabled)) assert.equal(v, false, "FORMS_ENABLED." + k);
  assert.match(forms, /^const APPLICATIONS_ENABLED = false;$/m);
  assert.match(read("wiki-sammeln/wiki-config.js"), /^const WIKI_OPEN = false;$/m);
});

test("Team (E8): genau die drei bestätigten Personen öffentlich, keine weiteren Einträge", () => {
  const team = constOf(read("js/team.js").match(/const TEAM_MEMBERS = \[[\s\S]*?\n\];/)[0], "TEAM_MEMBERS");
  assert.deepEqual(JSON.parse(JSON.stringify(team.map(m => [m.name, m.public]))), [["xZcRiTiCaLZz", true], ["Lucid", true], ["Akrios", true]]);
});

test("Fischpuzzle-Worker nutzt denselben Cache-Versionsparameter wie index.html", () => {
  const html = read("index.html").match(/src="js\/fish-solver\.js\?v=([^"]+)"/);
  const worker = read("js/fishpuzzle.js").match(/new Worker\("js\/fish-solver\.js\?v=([^"]+)"\)/);
  assert.ok(html && worker, "Versionsparameter fehlt");
  assert.equal(worker[1], html[1]);
});

test("jede lokal mit ?v= eingebundene Datei existiert", () => {
  const htmls = execFileSync("git", ["ls-files", "*.html"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  let n = 0;
  for (const h of htmls) for (const m of read(h).matchAll(/(?:src|href)="([^"#:]+?)\?v=[^"]+"/g)) {
    n++;
    // absolute Pfade unter dem Pages-Projektpfad (/origins2-helper/…) gelten ab der Repository-Wurzel
    const rel = m[1].startsWith("/") ? m[1].replace(/^\/origins2-helper\//, "") : join(dirname(h), m[1]);
    assert.ok(existsSync(join(ROOT, normalize(rel))), `${h}: ${m[1]} fehlt`);
  }
  assert.ok(n > 20);
});

// Changelog v0.10: Das Datum setzt die Projektleitung erst am tatsächlichen Veröffentlichungstag.
// Die Tests gelten für beide Zustände – ohne Datum (Release-Kandidat) und mit Datum (finaler Stand) –
// und prüfen jeweils beide Varianten, unabhängig davon, welcher Zustand gerade im Repository steht.
const CL_SRC = read("js/changelog.js");
const CL_DATA = CL_SRC.slice(0, CL_SRC.indexOf("function clEsc"));
const DRAFT_DATE = /(const CHANGELOG_ENTWURF = \{\s*version: "0\.10",\s*)date: (?:null|"[^"]*")/;
const withDate = d => CL_DATA.replace(DRAFT_DATE, "$1date: " + (d === null ? "null" : JSON.stringify(d)));
const changelogCacheVersion = () => read("index.html").match(/js\/changelog\.js\?v=([^"]+)"/)[1];
const releaseCacheVersion = date => date.replaceAll("-", "") + "-v010";
const isIsoDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + "T00:00:00Z").toISOString().startsWith(d);

test("Changelog v0.10: Eintrag zweisprachig und vollständig", () => {
  assert.match(CL_DATA, DRAFT_DATE, "Entwurf v0.10 mit Datumsfeld");
  const draft = constOf(CL_DATA, "CHANGELOG_ENTWURF");
  assert.equal(draft.version, "0.10", "Version (Projektleitung 2026-12-06)");
  assert.ok(draft.title && draft.titleEn && draft.items.length > 0);
  for (const it of draft.items) {
    assert.ok(["new", "improved", "fixed"].includes(it.type), it.de);
    assert.ok(it.de.trim() && it.en.trim(), "DE/EN vollständig");
    assert.doesNotMatch(it.de + it.en, /black ?jack|catch the king|discord-login|discord login/i, "keine Ankündigung zurückgestellter/geschlossener Funktionen");
  }
});

test("Changelog ohne Datum (Release-Kandidat): v0.10 verborgen, v0.9 oben", () => {
  const log = constOf(withDate(null), "CHANGELOG");
  assert.equal(log[0].version, "0.9");
  assert.ok(!log.some(v => v.version === "0.10"));
});

test("Changelog mit Datum (finaler Stand): v0.10 oben mit diesem Datum, danach v0.9, kein Doppel", () => {
  for (const d of ["2026-12-18", "2027-01-02"]) {
    const log = constOf(withDate(d), "CHANGELOG");
    assert.equal(log[0].version, "0.10"); assert.equal(log[0].date, d);
    assert.equal(log[1].version, "0.9");
    assert.equal(log.filter(v => v.version === "0.10").length, 1);
  }
});

test("Changelog im Repository: gültiger Zustand; mit Datum auch Cache-Version von changelog.js nachgezogen", () => {
  const { date } = constOf(CL_DATA, "CHANGELOG_ENTWURF");
  const log = constOf(CL_DATA, "CHANGELOG");
  if (date === null) {
    assert.equal(log[0].version, "0.9");
    assert.doesNotMatch(changelogCacheVersion(), /-v010$/, "Release-Cache-Version ohne Datum");
    return;
  }
  assert.ok(isIsoDate(date), "Datum im Format JJJJ-MM-TT: " + date);
  assert.ok(date >= log[1].date, "Datum nicht vor v0.9");
  assert.equal(log[0].version, "0.10");
  // Beim Setzen des Datums muss die Cache-Version auf einen eindeutigen Release-Wert gesetzt werden
  // (z. B. 20261218-v010), sonst sehen Besucher den alten Stand. Ein RC-Wert wie 20261206-rc2 reicht nicht,
  // auch wenn er zufällig dasselbe Datum enthält (GPT2 R1a).
  assert.equal(changelogCacheVersion(), releaseCacheVersion(date), "Cache-Version von changelog.js in index.html");
});

test("zurückgestellt sind nur Black Jack und Catch the King – Kernfunktionen bleiben", () => {
  const files = execFileSync("git", ["ls-files", "*.html", "js/*.js"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  for (const f of files) assert.doesNotMatch(read(f), /black ?jack|catch the king/i, f + " kündigt einen zurückgestellten Helper an");
  const html = read("index.html");
  for (const v of ["uebersicht", "upp-rechner", "skilltree", "bosse", "kalender", "event-helper"])
    assert.match(html, new RegExp(`data-view="${v}"`), "Ansicht fehlt: " + v);
  assert.match(html, /id="fp-root"/, "Fischpuzzle fehlt");
  assert.match(html, /id="chat-float"/, "Chat (FAQ) fehlt");
  assert.match(html, /class="lang-switch"/, "Sprachumschaltung fehlt");
  assert.ok(existsSync(join(ROOT, "wiki-sammeln/index.html")) && existsSync(join(ROOT, "uebersetzen/index.html")));
});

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

test("Changelog: Release-Entwurf ist zweisprachig, ohne Version/Datum und wird nicht angezeigt", () => {
  const src = read("js/changelog.js");
  const draft = constOf(src.slice(0, src.indexOf("function clEsc")), "CHANGELOG_ENTWURF");
  const log = constOf(src.slice(0, src.indexOf("function clEsc")), "CHANGELOG");
  assert.equal(draft.version, null, "Version legt die Projektleitung fest");
  assert.equal(draft.date, null, "Datum legt die Projektleitung fest");
  assert.ok(draft.title && draft.titleEn && draft.items.length > 0);
  for (const it of draft.items) {
    assert.ok(["new", "improved", "fixed"].includes(it.type), it.de);
    assert.ok(it.de.trim() && it.en.trim(), "DE/EN vollständig");
  }
  assert.ok(!log.some(v => v.title === draft.title || v.version == null), "Entwurf steht schon im angezeigten Changelog");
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

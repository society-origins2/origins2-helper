// Release-Kandidat (REL-02): geschlossene Zugänge, Cache-Versionen, Changelog-Entwurf.
// Prüft nur Dateien im Repository, kein Netz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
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
  // Die 11 abgenommenen Punkte (GPT2) bleiben wortgleich; ergänzt ist nur der Branding-Punkt (GPT1, HQ #17 7493245294).
  // Punkt 13 (Skilltree-Layout und Boni) nach GPT 1 7499150909 / 7499070353: genau ein weiterer DE/EN-Punkt,
  // die bisherigen 12 Punkte unverändert.
  assert.equal(draft.items.length, 13, "11 abgenommene Punkte + Branding + Skilltree");
  const hash = items => createHash("sha256").update(JSON.stringify(items.map(i => [i.type, i.de, i.en]))).digest("hex");
  assert.equal(hash(draft.items.slice(0, 11)),
    "701aa5dbfb0007b5271c3c7a6c930652b4c3fee0b3ab5f14290ecc4a64f637c6", "abgenommener Changelog-Wortlaut verändert");
  assert.equal(hash(draft.items.slice(0, 12)),
    "8c80f20641bb94b02a73af1e6359dea4d4b3b744c4637f70d7e87a3e69a77dec", "Punkte 1–12 (inkl. Branding, Stand 5262ace) verändert");
  const brand = draft.items[11];
  assert.match(brand.de, /Origins2 Helper[\s\S]*Logo[\s\S]*Favicon[\s\S]*Vorschaubild/);
  assert.match(brand.en, /Origins2 Helper[\s\S]*logo[\s\S]*favicon[\s\S]*preview image/);
  const st = draft.items[12];
  assert.equal(st.type, "improved");
  assert.match(st.de, /Skilltree[\s\S]*PvP links[\s\S]*PvM in der Mitte[\s\S]*Yohara rechts[\s\S]*Boni/);
  assert.match(st.en, /skill tree[\s\S]*PvP on the left[\s\S]*PvM in the middle[\s\S]*Yohara on the right[\s\S]*bonuses/);
  assert.doesNotMatch(st.de + st.en, /Yang|Kosten|cost/i, "keine Aussage zu noch unbekannten Yang-Kosten");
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

// Seit 4d8ee42 geändert (S1-Korrektur, Changelog-Punkt 13): neue Cache-Versionen, sonst laden Besucher den alten Stand.
test("Cache: skilltree.js und changelog.js gegenüber 4d8ee42 mit neuer Version", () => {
  const html = read("index.html");
  const v = f => html.match(new RegExp(`js/${f}\\.js\\?v=([^"]+)"`))[1];
  assert.notEqual(v("skilltree"), "20261207-st1", "skilltree.js");
  assert.notEqual(v("changelog"), "20261207-rc3", "changelog.js");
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

/* ---------- Branding Origins2 Helper (HQ #25) ---------- */
const bin = f => readFileSync(join(ROOT, f));
const pngSize = b => (assert.equal(b.toString("latin1", 1, 4), "PNG"), [b.readUInt32BE(16), b.readUInt32BE(20)]);
function webpInfo(b) {
  assert.equal(b.toString("latin1", 0, 4), "RIFF"); assert.equal(b.toString("latin1", 8, 12), "WEBP");
  assert.equal(b.toString("latin1", 12, 16), "VP8X", "erweitertes WebP (mit Alphakanal)");
  return { alpha: !!(b[20] & 0x10), w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
}
function jpegSize(b) {
  assert.ok(b[0] === 0xff && b[1] === 0xd8, "JPEG");
  for (let i = 2; i < b.length;) {
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error("keine Bildgröße");
}

test("Branding: eigenes Logo im Hero, kein Rebirth-Logo, offizielle Seite getrennt verlinkt", () => {
  const html = read("index.html");
  const img = html.match(/<img [^>]*class="hero-logo"[^>]*>/)[0];
  assert.match(img, /src="assets\/origins2-helper-logo\.webp"/);
  assert.match(img, /alt="Origins2 Helper"/);
  assert.match(img, /width="989" height="660"/);
  assert.doesNotMatch(html, /Rebirth|origins2-logo\.webp/, "altes Origins2-Rebirth-Logo");
  // Logo ist kein Link auf die offizielle Seite (keine scheinbare Zugehörigkeit)
  const wrap = html.match(/<div class="hero-logo-wrap">([\s\S]*?)<\/div>/)[1];
  assert.doesNotMatch(wrap, /<a\b/);
  assert.match(html, /<a href="https:\/\/origins2\.global" class="hero-official"[^>]*><span data-i18n="hero\.officialLink">/);
  const i18n = read("js/i18n.js");
  assert.equal((i18n.match(/"hero\.officialLink": "/g) || []).length, 2, "DE und EN");
  assert.doesNotMatch(i18n, /hero\.logoLink/);
  assert.match(read("js/app.js"), /origins2helper: `[\s\S]*aria-label="Origins2 Helper"/, "Text-Fallback");
  assert.match(html, /<img src="assets\/society-logo\.webp" alt="Gilde Society"/, "Society-Gildenlogo unverändert");
});

test("Branding: Web-Logo transparent, 989×660, unter 260 KB", () => {
  const b = bin("assets/origins2-helper-logo.webp"), i = webpInfo(b);
  assert.deepEqual([i.w, i.h, i.alpha], [989, 660, true]);
  assert.ok(b.length < 260 * 1024, b.length + " Bytes");
});

test("Branding: Favicons in richtiger Größe, überall mit neuer Cache-Version", () => {
  assert.deepEqual(pngSize(bin("assets/favicon-16.png")), [16, 16]);
  assert.deepEqual(pngSize(bin("assets/favicon-32.png")), [32, 32]);
  assert.deepEqual(pngSize(bin("assets/favicon.png")), [64, 64]);
  assert.deepEqual(pngSize(bin("assets/apple-touch-icon.png")), [180, 180]);
  const ico = bin("assets/favicon.ico");
  assert.equal(ico.readUInt16LE(2), 1, "ICO"); assert.equal(ico.readUInt16LE(4), 3, "drei Größen");
  const htmls = execFileSync("git", ["ls-files", "*.html"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
  let n = 0;
  for (const h of htmls) for (const m of read(h).matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)) {
    n++; assert.match(m[1], /\?v=20261206-brand$/, `${h}: ${m[1]}`);
  }
  assert.ok(n >= 7, "Favicon-Verweise: " + n);
});

test("Branding: Linkvorschau 1200×630, Metadaten passend", () => {
  const html = read("index.html");
  const meta = k => (html.match(new RegExp(`<meta (?:property|name)="${k}" content="([^"]+)"`)) || [])[1];
  const url = "https://society-origins2.github.io/origins2-helper/assets/vorschau-helper.jpg";
  assert.equal(meta("og:image"), url); assert.equal(meta("twitter:image"), url);
  assert.equal(meta("og:image:type"), "image/jpeg");
  assert.ok(meta("og:image:alt"));
  const [w, h] = jpegSize(bin("assets/vorschau-helper.jpg"));
  assert.deepEqual([w, h], [+meta("og:image:width"), +meta("og:image:height")]);
  assert.deepEqual([w, h], [1200, 630]);
});


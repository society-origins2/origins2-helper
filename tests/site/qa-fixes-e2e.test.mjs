/* DEV-01b – Browser-Regressionstests zu den QA-Funktionsbefunden (ChatGPT 2, HQ #9, 2026-12-05).
   Gleiche Umgebung wie smoke-e2e: lokaler Server, alle fremden Adressen blockiert.
   Ausführen:  node --test tests/site/qa-fixes-e2e.test.mjs   (ohne Playwright übersprungen) */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, extname, normalize } from "node:path";
import { ROOT } from "./load-scripts.mjs";
import { instrument } from "../e2e-artifacts.mjs";

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {}
const skip = !chromium && "Playwright nicht installiert";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon" };
let server, base, browser;

before(async () => {
  if (skip) return;
  server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = normalize(join(ROOT, p));
    if (!file.startsWith(normalize(ROOT))) { res.writeHead(403).end(); return; }
    try { const body = await readFile(file); res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }).end(body); }
    catch { res.writeHead(404).end("not found"); }
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = instrument(await chromium.launch());
});
after(async () => { await browser?.close(); server?.close(); });

async function open(path, { storage = {}, init = null, route = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "de-DE", acceptDownloads: true });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  if (route) await route(ctx);
  await ctx.addInitScript(s => { if (!sessionStorage.getItem("__seeded")) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); } }, storage);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [], consoleErrors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") consoleErrors.push(m.text()); });
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(300);
  return { ctx, page, errors, consoleErrors };
}
const visible = (page, view) => page.evaluate(v => { const el = document.querySelector(`[data-view="${v}"]`); return !!el && !el.hidden; }, view);

test("Beschädigter Speicher (null/Array/Zahl) bricht weder Upp-Rechner noch andere Tools", { skip }, async () => {
  for (const bad of ["null", "[]", "5"]) {
    const { ctx, page, errors } = await open("/#upp-rechner", { storage: { "o2h.bought": bad, "o2h.uppAlt": bad, "o2h.marketPrices": bad, "o2h.uppState": bad } });
    assert.deepEqual(errors, [], bad);
    assert.ok(await page.locator("#upp-result").evaluate(el => el.textContent.trim().length > 0), `${bad}: Ergebnis gerendert`);
    await page.click('a[href="#kalender"], [data-tab="kalender"]').catch(() => page.evaluate(() => { location.hash = "#kalender"; }));
    await page.waitForFunction(() => { const el = document.querySelector('[data-view="kalender"]'); return el && !el.hidden; });
    assert.ok(await page.evaluate(() => document.querySelectorAll("#cal-grid *, .cal-grid *").length > 0), `${bad}: Kalender läuft`);
    await ctx.close();
  }
});

test("Fehler beim Start eines Tools stoppt die übrigen nicht und bleibt in der Konsole sichtbar", { skip }, async () => {
  // initCalendar wird zu einer Funktion, die wirft (Attrappe für einen beliebigen Startfehler)
  const init = () => Object.defineProperty(window, "initCalendar", { get: () => () => { throw new Error("Testfehler Kalender"); }, set: () => {}, configurable: false });
  const { ctx, page, consoleErrors } = await open("/?skill=pvm-2#skilltree", { init });
  assert.ok(consoleErrors.some(m => /Start von Kalender/.test(m)), consoleErrors.join(" | "));
  assert.ok(await visible(page, "skilltree"), "Navigation läuft");
  assert.ok(await page.evaluate(() => document.querySelectorAll("#st-svg .st-node").length > 0), "Skilltree nach dem Kalender gestartet");
  assert.ok(await page.evaluate(() => typeof fp !== "undefined" && !!document.querySelector("#fp-root .fp-cell")), "Fischpuzzle gestartet");
  await ctx.close();
});

test("Sprachwechsel bei ?lang=en: Adresse wird mitgezogen, Neuladen bleibt Deutsch", { skip }, async () => {
  const { ctx, page, errors } = await open("/?lang=en&skill=pvm-2#skilltree");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "en");
  await page.click('[data-lang="de"]');
  assert.match(page.url(), /[?&]lang=de/);
  assert.match(page.url(), /skill=pvm-2/);
  assert.match(page.url(), /#skilltree$/);
  await page.reload({ waitUntil: "load" });
  assert.equal(await page.evaluate(() => document.documentElement.lang), "de");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Geteilter Upp-Link ohne Enigma überschreibt gespeicherte Enigma-Auswahl beim Empfänger", { skip }, async () => {
  const line = "schwert-1h-pvp";
  const { ctx, page, errors } = await open(`/?line=${line}&from=0&to=38#upp-rechner`, { storage: { "o2h.uppAlt": JSON.stringify({ [line]: { 2: "enigma" } }) } });
  // alter Link ohne alt-Parameter: gespeicherte Auswahl greift weiter (bewusst unverändert)
  assert.ok(await page.evaluate(l => JSON.parse(localStorage.getItem("o2h.uppAlt") || "{}")[l], line));
  // neuer Link: shareUpp setzt alt immer, auch leer
  await page.evaluate(l => { localStorage.setItem("o2h.uppAlt", "{}"); window.copyText = async u => { window.__shared = u; return true; }; }, line);
  await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
  await page.click("#upp-share");
  const shared = await page.waitForFunction(() => window.__shared).then(h => h.jsonValue());
  const u = new URL(shared);
  assert.equal(u.searchParams.get("alt"), "", "alt= ist leer, aber vorhanden");
  // Empfänger mit gespeicherter Enigma-Auswahl öffnet den Link → Auswahl für diese Reihe aufgehoben
  const r = await open(u.pathname + u.search + u.hash, { storage: { "o2h.uppAlt": JSON.stringify({ [line]: { 2: "enigma" } }) } });
  assert.equal(await r.page.evaluate(l => JSON.parse(localStorage.getItem("o2h.uppAlt") || "{}")[l], line), undefined);
  assert.deepEqual([...errors, ...r.errors], []);
  await r.ctx.close(); await ctx.close();
});

test("Preisfeld: exakte Eingabe bleibt exakt (kein Runden über die Kurzform)", { skip }, async () => {
  const { ctx, page, errors } = await open("/?line=schwert-1h-pvp&from=0&to=38#upp-rechner", { storage: { "o2h.listView": "table", "o2h.priceEdit": "1" } });
  const id = await page.evaluate(() => {
    const inp = document.querySelector("#upp-result [data-price]");
    inp.value = "1.234.567"; inp.dispatchEvent(new Event("change", { bubbles: true }));
    return inp.dataset.price;
  });
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(i => JSON.parse(localStorage.getItem("o2h.marketPrices"))[i], id), 1234567);
  const shown = await page.evaluate(i => document.querySelector(`#upp-result [data-price="${i}"]`).value, id);
  assert.equal(shown, "1.234.567", "Feld zeigt den exakten Wert");
  // erneutes Bestätigen ohne Änderung verändert den Preis nicht
  await page.evaluate(i => { const inp = document.querySelector(`#upp-result [data-price="${i}"]`); inp.dispatchEvent(new Event("change", { bubbles: true })); }, id);
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(i => JSON.parse(localStorage.getItem("o2h.marketPrices"))[i], id), 1234567);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Skilltree-PNG: Auswahlwechsel während des Ladens ändert den laufenden Export nicht", { skip }, async () => {
  // Icon-Daten absichtlich langsam ausliefern, damit der Export auf sie wartet
  const route = ctx => ctx.route(u => u.href.includes("icons-data-full.js"), async r => { await new Promise(x => setTimeout(x, 1500)); await r.continue(); });
  const { ctx, page, errors } = await open("/?skill=pvm-2#skilltree", { route });
  const dl = page.waitForEvent("download");
  await page.click("#st-dl-png");
  await page.waitForTimeout(200);
  await page.evaluate(() => stSelect({ pvm: 5, pvp: 3, yohara: 0 }, true));
  const d = await dl;
  assert.match(d.suggestedFilename(), /pvm-2\.png$/, d.suggestedFilename());
  assert.deepEqual(errors, []);
  await ctx.close();
});

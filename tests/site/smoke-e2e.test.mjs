/* DEV-01b – Rauchtest der ganzen Seite im Headless-Browser.
   Alle fremden Adressen (Supabase, Zähler, Twitch/Kick, Worker, Schriften-CDN …)
   werden blockiert bzw. simuliert: es geht nichts ins Internet und nichts in die
   produktive Datenbank.

   Prüft je Ansicht und Bildschirmbreite (1440 / 390 / 320 px):
   keine JS-Fehler, keine fehlenden lokalen Dateien, kein seitliches Überlaufen.
   Dazu Navigation (Reiter, Direktlinks, Zurück), Sprachwechsel, Suche in
   Sammelstelle und Übersetzer sowie den PNG-Download der Einkaufsliste
   (Icon-Daten dürfen erst dabei geladen werden).

   Ausführen:  node --test tests/site/smoke-e2e.test.mjs
   (braucht Playwright + Chromium; fehlt es, wird übersprungen) */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, extname, normalize } from "node:path";
import { ROOT } from "./load-scripts.mjs";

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
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

async function open(path, { width = 1440, height = 900, locale = "de-DE" } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale, acceptDownloads: true });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  const page = await ctx.newPage();
  const errors = [], missing = [], requests = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => requests.push(r.url()));
  page.on("response", r => { if (r.url().startsWith(base) && r.status() >= 400) missing.push(`${r.status()} ${r.url()}`); });
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(300);
  return { ctx, page, errors, missing, requests };
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const VIEWS = ["uebersicht", "upp-rechner", "skilltree", "bosse", "kalender", "event-helper", "guides", "team"];
const PAGES = [...VIEWS.map(v => "/#" + v), "/wiki-sammeln/", "/uebersetzen/", "/datenschutz/"];

for (const width of [1440, 390, 320]) {
  test(`Alle Ansichten bei ${width} px: keine Fehler, kein Überlaufen`, { skip }, async () => {
    const problems = [];
    for (const path of PAGES) {
      const { ctx, page, errors, missing } = await open(path, { width, height: width > 500 ? 900 : 740 });
      const ov = await overflow(page);
      if (errors.length) problems.push(`${path}: JS-Fehler ${errors.join(" | ")}`);
      if (missing.length) problems.push(`${path}: fehlt ${missing.join(" | ")}`);
      if (ov > 0) problems.push(`${path}: ${ov} px seitlicher Überlauf`);
      if (path.startsWith("/#")) {
        const visible = await page.evaluate(() => [...document.querySelectorAll("[data-view]")].filter(v => !v.hidden).map(v => v.dataset.view));
        if (visible.length !== 1 || visible[0] !== path.slice(2)) problems.push(`${path}: sichtbar ${visible.join(",")}`);
      }
      await ctx.close();
    }
    assert.equal(problems.length, 0, problems.join("\n"));
  });
}

test("Navigation: Reiter, Direktlinks, unbekannter Anker, Zurück-Taste", { skip }, async () => {
  const { ctx, page, errors } = await open("/");
  const active = () => page.evaluate(() => [...document.querySelectorAll("[data-view]")].find(v => !v.hidden)?.dataset.view);
  assert.equal(await active(), "uebersicht");
  for (const v of ["kalender", "upp-rechner", "bosse"]) {
    await page.click(`[data-tab="${v}"]`);
    await page.waitForFunction(x => location.hash === "#" + x && !document.querySelector(`[data-view="${x}"]`).hidden, v);
    assert.equal(await active(), v);
    assert.equal(await page.getAttribute(`[data-tab="${v}"]`, "aria-selected"), "true");
  }
  await page.goBack(); await page.waitForFunction(() => location.hash === "#upp-rechner" && !document.querySelector('[data-view="upp-rechner"]').hidden);
  assert.equal(await active(), "upp-rechner");
  await page.evaluate(() => { location.hash = "#gibt-es-nicht"; });
  await page.waitForFunction(() => !document.querySelector('[data-view="uebersicht"]').hidden);
  assert.equal(await active(), "uebersicht", "unbekannter Anker → Übersicht");
  await page.evaluate(() => { location.hash = "#minispiele"; });
  await page.waitForFunction(() => !document.querySelector('[data-view="event-helper"]').hidden);
  assert.equal(await active(), "event-helper", "alter Link #minispiele");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Sprache: ?lang=en schaltet auf Englisch, Umschalter zurück auf Deutsch", { skip }, async () => {
  const { ctx, page, errors } = await open("/?lang=en#upp-rechner");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "en");
  await page.click('[data-lang="de"]');
  await page.waitForFunction(() => document.documentElement.lang === "de");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Leistung: Icon-Daten (ca. 356 KB) werden erst beim PNG-Download geladen", { skip }, async () => {
  const { ctx, page, errors, requests } = await open("/#upp-rechner");
  assert.ok(!requests.some(u => u.includes("icons-data-full.js")), "beim Seitenaufruf nicht geladen");
  const btn = page.locator("#upp-dl-png");
  await btn.waitFor({ state: "visible", timeout: 5000 });
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), btn.click()]);
  assert.ok(requests.some(u => u.includes("icons-data-full.js")), "beim Download nachgeladen");
  assert.equal(await page.evaluate(() => typeof ITEM_ICON_DATA === "object" && Object.keys(ITEM_ICON_DATA).length > 50), true);
  assert.match(download.suggestedFilename(), /\.png$/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Leistung: PNG-Download klappt auch, wenn die Icon-Daten nicht ladbar sind", { skip }, async () => {
  const { ctx, page, errors } = await open("/#upp-rechner");
  await ctx.route(u => u.href.includes("icons-data-full.js"), r => r.abort());
  const btn = page.locator("#upp-dl-png");
  await btn.waitFor({ state: "visible", timeout: 5000 });
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), btn.click()]);
  assert.match(download.suggestedFilename(), /\.png$/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Suche: Übersetzer filtert die Liste und zeigt bei keinem Treffer einen Hinweis", { skip }, async t => {
  const { ctx, page, errors } = await open("/uebersetzen/");
  // Nach LEG-01 Phase 2 liegt der Übersetzer komplett hinter dem Freundes-Login → dort nicht prüfbar
  if (await page.evaluate(() => document.getElementById("tr-list")?.classList.contains("fa-only") && !document.documentElement.classList.contains("fa-friend"))) {
    await ctx.close(); t.skip("Übersetzer nur nach Login (LEG-01 Phase 2)"); return;
  }
  const rows = () => page.locator("#tr-list .tr-row").count();
  await page.check('input[name="tr-show"][value="all"]', { force: true }).catch(() => {});
  await page.waitForTimeout(100);
  const all = await rows();
  assert.ok(all > 10, `Liste gefüllt (${all})`);
  await page.fill("#tr-search", "mat-0");
  const some = await rows();
  assert.ok(some > 0 && some < all, `Filter wirkt (${some}/${all})`);
  await page.fill("#tr-search", "zzzz-kein-treffer");
  assert.equal(await rows(), 0);
  assert.equal(await page.locator("#tr-list .tr-empty").count(), 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Suche: Wiki-Sammelstelle filtert den Baum (ohne Supabase)", { skip }, async () => {
  const { ctx, page, errors } = await open("/wiki-sammeln/");
  const leaves = () => page.evaluate(() => document.querySelectorAll("#ws-tree li, #ws-tree .ws-leaf, #ws-tree [data-pfad]").length);
  const all = await leaves();
  assert.ok(all > 0, "Baum gefüllt");
  await page.fill("#ws-search", "zzzz-kein-treffer");
  await page.waitForTimeout(100);
  const none = await leaves();
  assert.ok(none < all, `Filter wirkt (${none}/${all})`);
  await page.fill("#ws-search", "");
  await page.waitForTimeout(100);
  assert.equal(await leaves(), all, "leere Suche zeigt wieder alles");
  assert.deepEqual(errors, []);
  await ctx.close();
});

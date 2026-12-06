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

async function open(path, { width = 1440, height = 900, locale = "de-DE", time = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale, acceptDownloads: true });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  const page = await ctx.newPage();
  if (time) await page.clock.setFixedTime(new Date(time));   // feste Uhrzeit für datumsabhängige Ansichten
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

// Datumsabhängig: Am 6. Dezember 2026 machte ein langer Tages-Event (nicht umbrechende Restzeit) die
// Kalenderspalte bei 320 px um 7 px zu breit. Mit fester Uhrzeit unabhängig vom Testtag prüfbar.
test("Kalender bei 320 px am 6. Dezember 2026 (DE/EN): kein Überlaufen", { skip }, async () => {
  for (const [lang, locale] of [["de", "de-DE"], ["en", "en-GB"]]) for (const time of ["2026-12-06T12:00:00Z", "2026-12-06T19:30:00Z"]) {
    const { ctx, page, errors } = await open(`/?lang=${lang}#kalender`, { width: 320, height: 740, locale, time });
    assert.equal(await overflow(page), 0, `${lang} ${time}: seitlicher Überlauf`);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

// Halber Bildschirm (900–1200 px): „Mini-Leiste“ im Kopf brach zweizeilig um (Knopf 48 statt 32 px hoch)
test("Kopfzeile bei halber Breite (900/960/1024/1280 px, DE/EN): Mini-Leiste einzeilig, kein Überlaufen", { skip }, async () => {
  for (const [lang, locale] of [["de", "de-DE"], ["en", "en-GB"]]) for (const width of [900, 960, 1024, 1280]) {
    const { ctx, page, errors } = await open(`/?lang=${lang}`, { width, height: 900, locale });
    const r = await page.evaluate(() => {
      const btn = document.getElementById("dock-popout"), label = btn.querySelector('[data-i18n="dock.open"]');
      return { shown: btn.offsetParent !== null, btnH: btn.getBoundingClientRect().height, labelH: label.getBoundingClientRect().height,
               lineH: parseFloat(getComputedStyle(label).lineHeight) };
    });
    assert.ok(r.shown, `${lang} ${width}: Knopf nicht sichtbar`);
    assert.ok(r.labelH <= r.lineH * 1.2, `${lang} ${width}: „Mini-Leiste“ umgebrochen (${r.labelH} px)`);
    assert.ok(r.btnH <= 36, `${lang} ${width}: Knopf ${r.btnH} px hoch`);
    assert.equal(await overflow(page), 0, `${lang} ${width}: seitlicher Überlauf`);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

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

/* PNG prüfen: echte PNG-Datei, erwartete Breite, und im ersten Icon-Feld ist wirklich ein Bild
   gezeichnet (nicht nur der dunkle Hintergrund #0c0907). x/y = Icon-Position im Export (CSS-Pixel). */
async function checkPng(page, download, { width, x, y }) {
  const buf = await readFile(await download.path());
  assert.equal(buf.subarray(1, 4).toString(), "PNG", "PNG-Signatur");
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  assert.equal(w, width * 2, `Breite ${w} = ${width}×2 (Retina)`);
  assert.ok(h > 200, `Höhe ${h}`);
  const share = await page.evaluate(async ({ b64, x, y }) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(x * 2 + 4, y * 2 + 4, 56, 56).data;   // Inneres des 32×32-Feldes (Rand ausgespart)
    let diff = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 12) + Math.abs(d[i + 1] - 9) + Math.abs(d[i + 2] - 7) > 40) diff++;
    return diff / (d.length / 4);
  }, { b64: buf.toString("base64"), x, y });
  assert.ok(share > 0.05, `Icon gezeichnet (${(share * 100).toFixed(1)} % Bildpunkte ≠ Hintergrund)`);
}
async function download(page, selector) {
  const btn = page.locator(selector);
  await btn.waitFor({ state: "visible", timeout: 5000 });
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), btn.click()]);
  assert.match(dl.suggestedFilename(), /\.png$/);
  return dl;
}
// Layout laut js/upp.js (downloadPng) bzw. js/skilltree.js (stDownloadPng): erstes Icon bei (PAD, HEAD + 3)
const UPP_PNG = { width: 640, x: 22, y: 95 };       // Upp-Reihe komplett → > 8 Materialien → 2 Spalten
const ST_PNG = { width: 390, x: 22, y: 99 };        // eine Skilltree-Stufe → ≤ 10 Items → 1 Spalte

for (const blocked of [false, true]) {
  const how = blocked ? "Icon-Daten nicht ladbar → normale Bilddateien" : "Icon-Daten nachgeladen";
  test(`PNG-Export Upp-Rechner (${how})`, { skip }, async () => {
    const { ctx, page, errors, requests } = await open("/#upp-rechner");
    assert.ok(!requests.some(u => u.includes("icons-data-full.js")), "beim Seitenaufruf nicht geladen");
    if (blocked) await ctx.route(u => u.href.includes("icons-data-full.js"), r => r.abort());
    const dl = await download(page, "#upp-dl-png");
    assert.ok(requests.some(u => u.includes("icons-data-full.js")), "beim Download angefragt");
    assert.equal(await page.evaluate(() => typeof ITEM_ICON_DATA === "object"), !blocked);
    const cols = await page.evaluate(() => listData().items.length > 8 ? 2 : 1);
    await checkPng(page, dl, cols === 2 ? UPP_PNG : { ...UPP_PNG, width: 380 });
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test(`PNG-Export Skilltree (${how})`, { skip }, async () => {
    const { ctx, page, errors } = await open("/?skill=pvm-2#skilltree");
    if (blocked) await ctx.route(u => u.href.includes("icons-data-full.js"), r => r.abort());
    const dl = await download(page, "#st-dl-png");
    const cols = await page.evaluate(() => stListItems().items.length > 10 ? 2 : 1);
    await checkPng(page, dl, cols === 1 ? ST_PNG : { ...ST_PNG, width: 660 });
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test("Mobil-Matrix 320/359/360/375/390 px × DE/EN: Upp, Skilltree, Kalender, Übersetzer", { skip }, async () => {
  const problems = [];
  for (const lang of ["de", "en"]) for (const width of [320, 359, 360, 375, 390]) {
    for (const path of ["/#upp-rechner", "/#skilltree", "/#kalender", "/uebersetzen/"]) {
      const url = path.replace(/^(\/[^#]*)(#.*)?$/, (m, a, h) => `${a}?lang=${lang}${h || ""}`);
      const { ctx, page, errors } = await open(url, { width, height: 740, locale: lang === "de" ? "de-DE" : "en-US" });
      const ov = await overflow(page);
      if (ov > 0) problems.push(`${lang} ${width}px ${path}: ${ov} px Überlauf`);
      if (errors.length) problems.push(`${lang} ${width}px ${path}: ${errors.join(" | ")}`);
      await ctx.close();
    }
  }
  assert.equal(problems.length, 0, problems.join("\n"));
});

test("Lange Itemnamen in der Upp-Materialauswahl: kein Überlauf, nichts abgeschnitten", { skip }, async () => {
  const problems = [];
  for (const width of [320, 359, 360, 390]) {
    const { ctx, page } = await open("/#upp-rechner", { width, height: 740 });
    const r = await page.evaluate(() => {
      const names = [...document.querySelectorAll(".alt-name")];
      if (!names.length) return { none: true };
      // längster denkbarer Fall: sehr langer Name ohne Leerzeichen und ein normaler langer Name
      names.forEach((n, i) => { n.lastChild.textContent = i % 2 ? "Drachenschuppen-Kyanitschwert der Verdammnis" : "Kyanitschwertverzauberungsrollenbehälter"; });
      const W = document.documentElement.clientWidth, out = [];
      document.querySelectorAll(".alt-item").forEach(item => {
        const ir = item.getBoundingClientRect();
        if (ir.right > W + 0.5) out.push("Element ragt über den Rand");
        item.querySelectorAll(".alt-name, .seg").forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.right > ir.right + 0.5) out.push(`${el.className} ragt aus dem Kasten`);
          if (el.scrollWidth > el.clientWidth + 1) out.push(`${el.className} abgeschnitten`);
        });
      });
      return { out, sw: document.documentElement.scrollWidth - W };
    });
    if (r.none) problems.push(`${width}px: keine Materialauswahl gefunden`);
    else { if (r.sw > 0) problems.push(`${width}px: ${r.sw} px Überlauf`); r.out.forEach(o => problems.push(`${width}px: ${o}`)); }
    await ctx.close();
  }
  assert.equal(problems.length, 0, problems.join("\n"));
});

test("Mini-Fenster: keine Fehler, kein Überlauf", { skip }, async () => {
  const problems = [];
  const MINIS = [["upp", "upp-rechner", 470, 800], ["skill", "skilltree", 470, 800], ["fish", "event-helper", 470, 800],
    ["boss", "bosse", 1180, 84], ["dock", "uebersicht", 420, 64], ["ref", "uebersicht", 420, 780]];
  for (const lang of ["de", "en"]) for (const [mode, hash, width, height] of MINIS) {
    const { ctx, page, errors, missing } = await open(`/?mini=${mode}&lang=${lang}#${hash}`, { width, height, locale: lang === "de" ? "de-DE" : "en-US" });
    const ov = await overflow(page);
    if (ov > 0) problems.push(`${mode}/${lang}: ${ov} px Überlauf`);
    if (errors.length) problems.push(`${mode}/${lang}: ${errors.join(" | ")}`);
    if (missing.length) problems.push(`${mode}/${lang}: fehlt ${missing.join(" | ")}`);
    await ctx.close();
  }
  assert.equal(problems.length, 0, problems.join("\n"));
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

/* REL-02 – Release-Testmatrix v0.10: Lücken, die smoke-e2e / qa-fixes-e2e / forms-e2e nicht abdecken.
   Gleiche Umgebung: lokaler Server, alle fremden Adressen blockiert (kein Internet, keine Datenbank).
   - Übersetzer in DE/EN/RO/TR: Hinweise ohne Ein-Klick-Versprechen, Senden gesperrt ohne Anfrage,
     Datei-Download, Eingaben bleiben im Browser
   - Fischpuzzle Ende-zu-Ende mit echtem Web-Worker (Desktop + Mobil, DE/EN): Worker erzeugt, Antworten gezählt,
     keine lokale Rechnung; Gegenprobe ohne Worker; Spielstand nach Neuladen
   - Bosstimer: Countdown läuft mit der Uhr, Glocke bleibt nach Neuladen gespeichert
   - Einstellungen nach Neuladen: Weihnachtsmodus, Kalenderansicht, Sprache
   - Direktlinks auf jede Ansicht
   Ausführen:  node --test tests/site/release-matrix-e2e.test.mjs   (braucht Playwright) */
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

async function open(path, { width = 1440, height = 900, locale = "de-DE", clock = null, init = null, initArg } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale, acceptDownloads: true });
  if (init) await ctx.addInitScript(init, initArg);
  const foreign = [];
  await ctx.route(u => !u.href.startsWith(base), r => { foreign.push(r.request().url()); return r.abort(); });
  const page = await ctx.newPage();
  if (clock) await page.clock.install({ time: new Date(clock) });
  const errors = [], missing = [], requests = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => requests.push(r.url()));
  page.on("response", r => { if (r.url().startsWith(base) && r.status() >= 400) missing.push(`${r.status()} ${r.url()}`); });
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(300);
  return { ctx, page, errors, missing, requests, foreign };
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/* ---------- Übersetzer DE/EN/RO/TR ---------- */
const ONE_CLICK = /einem Klick|one click|un singur clic|tek tık/i;
const TR_EXPECT = {
  de: { off: /vorerst gesperrt/, file: /Datei/ },
  en: { off: /disabled for now/, file: /file/ },
  ro: { off: /dezactivat[ăa]? deocamdat[ăa]/, file: /fișier/ },
  tr: { off: /şimdilik kapalı/, file: /dosya/ }
};
for (const [lang, ex] of Object.entries(TR_EXPECT)) {
  for (const width of [1280, 360]) {
    test(`Übersetzer ${lang.toUpperCase()} bei ${width} px: Hinweise stimmen, Senden gesperrt ohne Anfrage, Datei-Download, Eingabe bleibt gespeichert`, { skip }, async () => {
      const { ctx, page, errors, missing, foreign } = await open(`/uebersetzen/?lang=${lang}`, { width, height: 800 });
      // DE/EN sind vollständig geprüft → „Zu erledigen“ leer; dann unter „Alle“ ein geprüftes Feld zum Korrigieren öffnen
      await page.waitForSelector("#tr-list input[data-lang]:visible, #tr-list .tr-empty");
      if (await page.$("#tr-list .tr-empty")) {
        await page.check('#tr-show input[value="all"]', { force: true });
        await page.click("#tr-list [data-fix]");
      }
      await page.waitForSelector("#tr-list input[data-lang]:visible");
      assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
      const intro = await page.textContent('[data-t="intro"]');
      const step3 = await page.textContent('[data-t="step3"]');
      assert.doesNotMatch(intro, ONE_CLICK, "Einleitung verspricht Senden mit einem Klick");
      assert.match(intro, ex.file, "Einleitung nennt die Datei");
      assert.match(step3, /xZcRiTiCaLZz/); assert.match(step3, /Discord/); assert.match(step3, ex.off);
      assert.ok((await overflow(page)) <= 0, "seitliches Überlaufen");
      // Eingabe → bleibt im Browser
      const input = page.locator("#tr-list input[data-lang]:visible").first();
      const id = await input.getAttribute("data-id"), il = await input.getAttribute("data-lang");
      await input.fill("Matrixtest " + lang); await input.press("Tab");
      // Senden: gesperrt, Hinweis, keine Anfrage (weder lokal an einen Worker noch nach außen)
      await page.fill("#tr-who", "Matrixtest");
      const before = foreign.length;
      await page.click("#tr-send");
      await page.waitForFunction(() => document.getElementById("tr-msg").textContent.trim());
      assert.match(await page.textContent("#tr-msg"), ex.off);
      assert.equal(foreign.length, before, "Anfrage nach außen beim Senden");
      // Download: JSON-Datei mit der Eingabe
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#tr-download")]);
      const data = JSON.parse(await readFile(await dl.path(), "utf8"));
      assert.match(JSON.stringify(data), new RegExp("Matrixtest " + lang));
      assert.match(await page.textContent("#tr-msg"), /xZcRiTiCaLZz/);
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("#tr-list input[data-lang], #tr-list .tr-empty", { state: "attached" });
      await page.check('#tr-show input[value="mine"]', { force: true });
      await page.waitForSelector("#tr-list input[data-lang]:visible");
      assert.equal(await page.inputValue(`#tr-list input[data-id="${id}"][data-lang="${il}"]`), "Matrixtest " + lang, "Eingabe nach Neuladen");
      assert.deepEqual(errors, []); assert.deepEqual(missing, []); assert.deepEqual(foreign, [], "fremde Adressen angefragt");
      await ctx.close();
    });
  }
}

/* ---------- Fischpuzzle mit echtem Worker ---------- */
/* Nachweis, wer rechnet (GPT2 Q2): zählt erzeugte Worker, echte Worker-Antworten ({ ok: true }) und
   lokale Rechnungen im Hauptthread (globale fishDecide/fishLuxAdvice, die fpAsk nur im Rückfall aufruft).
   fish-solver.js steht auch als normales Skript in index.html – ein geladenes Skript allein beweist nichts. */
const FISH_SPY = noWorker => {
  const spy = window.__fishSpy = { created: [], replies: 0, local: 0 };
  if (noWorker) window.Worker = undefined;   // Gegenprobe: Browser ohne Worker → fpGetWorker fällt auf lokal zurück
  else {
    const W = window.Worker;
    window.Worker = class extends W {
      constructor(url, opts) {
        super(url, opts); spy.created.push(String(url));
        this.addEventListener("message", e => { if (e.data && e.data.ok === true) spy.replies++; });
      }
    };
  }
  addEventListener("DOMContentLoaded", () => {
    for (const n of ["fishDecide", "fishLuxAdvice"]) {
      const f = window[n];
      if (typeof f === "function") window[n] = function (...a) { spy.local++; return f.apply(this, a); };
    }
  });
};
async function fishMoves(page, n) {
  for (let move = 1; move <= n; move++) {
    const t0 = Date.now();
    await page.click('#fp-root .fp-piece[data-s="5"]');
    await page.waitForSelector('#fp-root [data-fp="place"], #fp-root [data-fp="discard"]', { timeout: 20000 });
    const ms = Date.now() - t0;
    assert.ok(ms < 10000, `Vorschlag nach ${ms} ms`);
    const act = (await page.$('#fp-root [data-fp="place"]')) ? "place" : "discard";
    await page.click(`#fp-root [data-fp="${act}"]`);
    await page.waitForFunction(m => +document.getElementById("fp-used").textContent === m, move);
  }
}
for (const [width, locale] of [[1440, "de-DE"], [390, "en-US"]]) {
  test(`Fischpuzzle bei ${width} px (${locale}): Vorschlag vom Worker, Zug übernehmen, Stand nach Neuladen, Zurücksetzen`, { skip }, async () => {
    const { ctx, page, errors, missing } = await open("/#event-helper", { width, height: 900, locale, init: FISH_SPY, initArg: false });
    await page.waitForSelector("#fp-root .fp-piece[data-s]");
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem("o2h.fishPuzzle") || "null"));
    await fishMoves(page, 3);
    // Prefetch nach dem letzten Zug abwarten, dann zählen
    await page.waitForFunction(() => fpPending.size === 0, null, { timeout: 20000 });
    const spy = await page.evaluate(() => window.__fishSpy);
    assert.equal(spy.created.length, 1, "genau ein Worker erzeugt: " + JSON.stringify(spy.created));
    assert.match(spy.created[0], /^js\/fish-solver\.js\?v=/, "Worker-Skript mit Cache-Version");
    assert.ok(spy.replies >= 3, `echte Worker-Antworten: ${spy.replies}`);
    assert.equal(spy.local, 0, "im Normalfall keine lokale Rechnung im Hauptthread");
    assert.equal(await page.evaluate(() => fpWorkerOk), true);
    const s = await state();
    assert.equal(s.used, 3);
    const filled = await page.$$eval("#fp-root .fp-cell.is-filled", e => e.length);
    await page.reload({ waitUntil: "load" });
    await page.waitForSelector("#fp-root .fp-piece[data-s]");
    assert.equal(+(await page.textContent("#fp-used")), 3, "Züge nach Neuladen");
    assert.equal(await page.$$eval("#fp-root .fp-cell.is-filled", e => e.length), filled, "Brett nach Neuladen");
    await page.click("#fp-undo");
    await page.waitForFunction(() => +document.getElementById("fp-used").textContent === 2);
    await page.click("#fp-reset");
    await page.waitForFunction(() => +document.getElementById("fp-used").textContent === 0);
    assert.equal(await page.$$eval("#fp-root .fp-cell.is-filled", e => e.length), 0);
    assert.ok((await overflow(page)) <= 0, "seitliches Überlaufen");
    assert.deepEqual(errors, []); assert.deepEqual(missing, []);
    await ctx.close();
  });
}

test("Fischpuzzle Gegenprobe ohne Worker: Seite rechnet lokal, die Zählung erkennt es (kein Worker, keine Antwort)", { skip }, async () => {
  const { ctx, page, errors, missing } = await open("/#event-helper", { width: 1440, height: 900, init: FISH_SPY, initArg: true });
  await page.waitForSelector("#fp-root .fp-piece[data-s]");
  await fishMoves(page, 2);
  const spy = await page.evaluate(() => window.__fishSpy);
  assert.equal(spy.created.length, 0, "kein Worker");
  assert.equal(spy.replies, 0, "keine Worker-Antwort");
  assert.ok(spy.local >= 2, `lokale Rechnungen: ${spy.local}`);
  assert.equal(await page.evaluate(() => fpWorkerOk), false);
  assert.deepEqual(errors, []); assert.deepEqual(missing, []);
  await ctx.close();
});

/* ---------- Bosstimer ---------- */
test("Bosstimer: Countdown läuft mit der Uhr weiter, Glocke bleibt nach Neuladen an", { skip }, async () => {
  const { ctx, page, errors, missing } = await open("/#bosse", { clock: "2026-12-06T18:00:00+01:00" });
  await page.waitForSelector(".boss-card [data-count]");
  await page.clock.runFor(2000);
  const read = () => page.$$eval(".boss-card", cs => cs.map(c => c.dataset.id + "=" + c.querySelector("[data-count]").textContent.trim()));
  const a = await read();
  assert.ok(a.length >= 3, "Bosskarten");
  for (const x of a) assert.match(x, /=\S*\d/, "Countdown ohne Zahl: " + x);
  await page.clock.runFor(61000);
  const b = await read();
  assert.notDeepEqual(b, a, "Countdown bewegt sich nicht");
  const id = await page.$eval(".boss-card [data-bell]", el => el.dataset.bell);
  await page.click(`.boss-card [data-bell="${id}"]`);
  assert.equal(await page.getAttribute(`.boss-card [data-bell="${id}"]`, "aria-pressed"), "true");
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector(`.boss-card [data-bell="${id}"]`);
  assert.equal(await page.getAttribute(`.boss-card [data-bell="${id}"]`, "aria-pressed"), "true", "Glocke nach Neuladen");
  assert.deepEqual(errors, []); assert.deepEqual(missing, []);
  await ctx.close();
});

/* ---------- Einstellungen nach Neuladen ---------- */
// Hinweis: Die Look-Knöpfe Klassisch/Skizze hat die Projektleitung am 2026-12-04 aus der Seite genommen (28bebd4);
// sichtbar umschaltbar sind Weihnachtsmodus und Sprache.
test("Einstellungen bleiben nach Neuladen: Weihnachtsmodus, Kalenderansicht, Sprache", { skip }, async () => {
  const { ctx, page, errors, missing } = await open("/#kalender", { clock: "2026-12-06T12:00:00+01:00" });
  const xmas = () => page.evaluate(() => document.documentElement.classList.contains("xmas"));
  const start = await xmas();
  await page.click("[data-xmas-toggle]");
  assert.equal(await xmas(), !start, "Weihnachtsmodus umgeschaltet");
  await page.click('[data-cal-view="week"]');
  await page.click('.lang-switch [data-lang="en"]');
  await page.waitForFunction(() => document.documentElement.lang === "en");
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(300);
  assert.equal(await xmas(), !start, "Weihnachtsmodus nach Neuladen");
  assert.equal(await page.getAttribute("[data-xmas-toggle]", "aria-checked"), String(!start));
  assert.match(await page.getAttribute('[data-cal-view="week"]', "class"), /is-active/, "Kalenderansicht nach Neuladen");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "en", "Sprache nach Neuladen");
  assert.ok((await overflow(page)) <= 0);
  await page.click("[data-xmas-toggle]");
  await page.reload({ waitUntil: "load" });
  assert.equal(await xmas(), start, "zurückgeschaltet");
  assert.deepEqual(errors, []); assert.deepEqual(missing, []);
  await ctx.close();
});

/* ---------- Direktlinks ---------- */
test("Direktlinks: jede Ansicht öffnet sich direkt (DE und ?lang=en), ohne Fehler", { skip }, async () => {
  const VIEWS = ["uebersicht", "upp-rechner", "skilltree", "bosse", "kalender", "event-helper", "guides", "team"];
  for (const q of ["", "?lang=en"]) for (const v of VIEWS) {
    const { ctx, page, errors, missing } = await open(`/${q}#${v}`, { width: 1024, height: 800 });
    const shown = await page.evaluate(() => [...document.querySelectorAll("[data-view]")].filter(x => !x.hidden).map(x => x.dataset.view));
    assert.deepEqual(shown, [v], `${q}#${v}`);
    assert.equal(await page.getAttribute(`[data-tab="${v}"]`, "aria-selected"), "true", `Reiter ${v}`);
    assert.deepEqual(errors, [], `${q}#${v}`); assert.deepEqual(missing, [], `${q}#${v}`);
    await ctx.close();
  }
});

/* ---------- Branding Origins2 Helper (HQ #25) ---------- */
// Lesbarkeit: Der Schriftzug HELPER endet bei etwa 70 % der Logohöhe; im Weihnachtsmodus darf der Baum
// (Szene unter dem Logo) nicht darüber liegen.
for (const [width, height] of [[1440, 900], [960, 800], [390, 844], [320, 700]]) {
  for (const lang of ["de", "en"]) {
    test(`Branding bei ${width} px (${lang.toUpperCase()}): eigenes Logo geladen, Schriftzug frei, offizielle Seite verlinkt`, { skip }, async () => {
      for (const xmas of ["on", "off"]) {
        const { ctx, page, errors, missing, requests } = await open(`/?lang=${lang}`, { width, height,
          init: x => { if (!sessionStorage.getItem("__x")) { localStorage.setItem("o2h.xmas", x); sessionStorage.setItem("__x", "1"); } }, initArg: xmas });
        const logo = await page.evaluate(() => {
          const i = document.querySelector(".hero-logo"), r = i.getBoundingClientRect();
          const t = document.querySelector(".xmas-scene .xs-tree");
          return { src: i.getAttribute("src"), alt: i.alt, nw: i.naturalWidth, nh: i.naturalHeight, w: r.width, h: r.height,
            inLink: !!i.closest("a"), helperBottom: r.top + r.height * 0.70, treeTop: t ? t.getBoundingClientRect().top : null };
        });
        assert.equal(logo.src, "assets/origins2-helper-logo.webp");
        assert.equal(logo.alt, "Origins2 Helper");
        assert.deepEqual([logo.nw, logo.nh], [989, 660], "Logo geladen");
        assert.ok(logo.h >= 120 && Math.abs(logo.w / logo.h - 989 / 660) < 0.02, `Seitenverhältnis/Größe ${logo.w}×${logo.h}`);
        assert.equal(logo.inLink, false, "Logo verlinkt nicht auf die offizielle Seite");
        if (xmas === "on") assert.ok(logo.treeTop !== null && logo.treeTop >= logo.helperBottom, `Baum über dem Schriftzug (${xmas}): ${JSON.stringify(logo)}`);
        else assert.equal(logo.treeTop, null);
        const off = await page.$eval(".hero-official", a => { const r = a.getBoundingClientRect(); return { href: a.href, text: a.textContent.trim(), visible: r.width > 0 && r.height > 0 }; });
        assert.equal(off.href, "https://origins2.global/");
        assert.equal(off.text, lang === "de" ? "Offizielle Origins2-Webseite" : "Official Origins2 website");
        assert.ok(off.visible, "Link sichtbar");
        assert.ok(!requests.some(u => /origins2-logo\.webp/.test(u)), "altes Logo geladen");
        assert.ok((await overflow(page)) <= 0, "seitliches Überlaufen");
        assert.deepEqual(errors, []); assert.deepEqual(missing, []);
        await ctx.close();
      }
    });
  }
}

test("Branding: Text-Fallback „ORIGINS2 HELPER“, wenn das Logo nicht lädt; Favicon und Vorschau ausgeliefert", { skip }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  await ctx.route(/origins2-helper-logo\.webp/, r => r.abort());
  await ctx.addInitScript(() => localStorage.setItem("o2h.xmas", "on"));
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(base + "/", { waitUntil: "load" });
    await page.waitForSelector(".hero-logo-wrap .logo-fallback");
    await page.waitForSelector(".xmas-scene .xs-tree");
    assert.equal(await page.getAttribute(".logo-fallback", "aria-label"), "Origins2 Helper");
    assert.equal((await page.textContent(".logo-fallback")).replace(/\s+/g, ""), "ORIGINS2HELPER");
    // Weihnachtsbaum darf den Schriftzug HELPER im Fallback nicht überdecken
    const m = await page.evaluate(() => ({ helperBottom: document.querySelector(".logo-fallback small").getBoundingClientRect().bottom,
      treeTop: document.querySelector(".xmas-scene .xs-tree").getBoundingClientRect().top,
      overflow: document.documentElement.scrollWidth - window.innerWidth }));
    assert.ok(m.treeTop >= m.helperBottom - 2, `Baum über dem Fallback-Schriftzug bei ${width}px: ${JSON.stringify(m)}`);
    assert.ok(m.overflow <= 0, `kein seitliches Verschieben bei ${width}px`);
  }
  for (const [href, type] of [["assets/favicon-32.png?v=20261206-brand", "image/png"], ["assets/favicon-16.png?v=20261206-brand", "image/png"],
    ["assets/apple-touch-icon.png?v=20261206-brand", "image/png"], ["assets/vorschau-helper.jpg", "image/jpeg"]]) {
    assert.ok(await page.$(`link[href="${href}"], meta[content$="${href}"]`), "eingebunden: " + href);
    const r = await page.request.get(base + "/" + href);
    assert.equal(r.status(), 200, href); assert.equal(r.headers()["content-type"], type, href);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

/* Skilltree im überarbeiteten Ingame-Layout (Referenz-Screenshot der Projektleitung 2026-12-07):
   Zweige PvP links, PvM Mitte, Yohara rechts, Kette 1 → 9, zweigübergreifende Linien aus den Voraussetzungen,
   Rechnung unverändert. Desktop, Mobil (390/320) und Mini-Fenster.
   Gleiche Umgebung wie die übrigen Browsertests: lokaler Server, alle fremden Adressen blockiert.
   Ausführen:  node --test tests/site/skilltree-e2e.test.mjs   (braucht Playwright) */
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

async function open(path, { width = 1440, height = 900, locale = "de-DE" } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale });
  const foreign = [];
  await ctx.route(u => !u.href.startsWith(base), r => { foreign.push(r.request().url()); return r.abort(); });
  const page = await ctx.newPage();
  const errors = [], missing = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (r.url().startsWith(base) && r.status() >= 400) missing.push(`${r.status()} ${r.url()}`); });
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(300);
  return { ctx, page, errors, missing };
}
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/* Bildschirmmittelpunkte aller Knoten je Zweig */
const centers = page => page.evaluate(() => {
  const out = {};
  document.querySelectorAll("#st-svg .st-node").forEach(g => {
    const r = g.querySelector(".st-ring").getBoundingClientRect();
    (out[g.dataset.b] ||= [])[+g.dataset.i] = { x: r.x + r.width / 2, y: r.y + r.height / 2, d: r.width };
  });
  return out;
});
const cards = page => page.$$eval("#st-legend .st-leg", els => els.map(e => ({ b: e.dataset.b, txt: e.textContent.replace(/\s+/g, " ").trim() })));

test("Skilltree Desktop: Zweige links/Mitte/rechts, 27 Knoten mit Nummern, Ketten und Querverbindungen", { skip }, async () => {
  const { ctx, page, errors, missing } = await open("/#skilltree");
  assert.equal(await page.locator("#st-svg .st-node").count(), 27);
  assert.equal(await page.locator("#st-svg .st-edge:not(.st-link)").count(), 24, "3 × 8 Verbindungen im Zweig");
  assert.deepEqual(await page.$$eval("#st-svg .st-link", l => l.map(e => e.dataset.link).sort()), ["pvp-pvm", "yohara-pvm"]);
  assert.deepEqual((await cards(page)).map(c => c.b), ["pvp", "pvm", "yohara"], "Karten in Spielreihenfolge");
  const c = await centers(page);
  const xs = b => c[b].filter(Boolean).map(p => p.x);
  assert.ok(Math.max(...xs("pvp")) < Math.min(...xs("pvm")) && Math.max(...xs("pvm")) < Math.min(...xs("yohara")));
  // jede Nummer 1–9 steht genau einmal je Zweig
  for (const b of ["pvp", "pvm", "yohara"])
    assert.deepEqual(await page.$$eval(`#st-svg .st-node[data-b="${b}"] .st-badge text`, t => t.map(x => x.textContent)), ["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  // alle 27 Icons geladen (auch Yohara, im Spiel noch gesperrt)
  const icons = await page.$$eval("#st-svg .st-node image", im => im.map(i => i.getAttribute("href")));
  assert.equal(new Set(icons).size, 27);
  assert.deepEqual(errors, []); assert.deepEqual(missing, []);
  await ctx.close();
});

test("Skilltree: Auswahl füllt Kette und Voraussetzungen, Rechnung wie aus den Daten", { skip }, async () => {
  const { ctx, page, errors } = await open("/#skilltree");
  await page.locator('#st-svg .st-node[data-b="yohara"][data-i="0"]').click();
  await page.waitForTimeout(150);
  const cs = await cards(page);
  assert.match(cs.find(x => x.b === "pvm").txt, /9 \/ 9.*Vollständig/);
  assert.match(cs.find(x => x.b === "yohara").txt, /1 \/ 9.*Bis Stufe 1/);
  assert.match(cs.find(x => x.b === "pvp").txt, /0 \/ 9.*Nicht gewählt/);
  assert.equal(await page.locator('#st-svg .st-link[data-link="yohara-pvm"].is-on').count(), 1);
  assert.equal(await page.locator('#st-svg .st-link[data-link="pvp-pvm"].is-on').count(), 0);
  assert.equal(await page.locator('#st-svg .st-node.is-on').count(), 10);
  assert.equal(await page.locator('#st-svg .st-node.is-cur .st-mark').count(), 1, "Markierung über dem Ziel");

  // PvP 3 braucht nur die PvM-Grundlage; Mengen = Summe der Stufen aus den Daten
  await page.goto(base + "/?skill=pvp-3#skilltree"); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const exp = {};
    [SKILL_TREE.pvm.nodes[0], ...SKILL_TREE.pvp.nodes.slice(0, 3)].forEach(n => Object.entries(n.mats).forEach(([k, q]) => exp[k] = (exp[k] || 0) + q));
    const tot = stTotals(stNeeded(stSel));
    return { exp, got: tot.mats, stages: tot.stages, yang: tot.yang };
  });
  assert.deepEqual(r.got, r.exp); assert.equal(r.stages, 4); assert.equal(r.yang, null, "Yang je Stufe unbekannt");
  assert.match((await cards(page)).find(x => x.b === "pvm").txt, /1 \/ 9.*Voraussetzung/);
  assert.equal(await page.locator('#st-svg .st-link[data-link="pvp-pvm"].is-on').count(), 1);
  // Stufenliste nennt die Boni
  assert.match(await page.locator(".st-stages").textContent(), /Max\. TP \+2000/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Skilltree mobil (390/320, DE/EN) und Mini-Fenster: kein Überlauf, ausreichend große Ziele, Karten lesbar", { skip }, async () => {
  const problems = [];
  for (const [path, width, height, lang] of [["/?skill=pvp-6,yohara-1#skilltree", 390, 844, "de"], ["/?lang=en&skill=pvm-5#skilltree", 320, 700, "en"],
    ["/?mini=skill&skill=pvm-9,pvp-9,yohara-9#skilltree", 470, 800, "de"], ["/?mini=skill&lang=en#skilltree", 360, 640, "en"]]) {
    const { ctx, page, errors } = await open(path, { width, height, locale: lang === "de" ? "de-DE" : "en-US" });
    const tag = `${width}px ${lang}${path.includes("mini") ? " mini" : ""}`;
    const ov = await overflow(page);
    if (ov > 0) problems.push(`${tag}: ${ov} px Überlauf`);
    const box = await page.locator(".st-tree").boundingBox(), svg = await page.locator("#st-svg").boundingBox();
    if (svg.x < box.x - 0.5 || svg.x + svg.width > box.x + box.width + 0.5) problems.push(`${tag}: Baum ragt aus dem Rahmen`);
    const hit = await page.$eval("#st-svg .st-hit", e => e.getBoundingClientRect().width);
    if (hit < 24) problems.push(`${tag}: Tippfläche ${hit.toFixed(1)} px < 24 px`);
    // Kartentexte nicht abgeschnitten (Name und Zähler vollständig sichtbar)
    const clipped = await page.$$eval("#st-legend .st-leg-top > *", els => els.filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > e.closest(".st-leg").getBoundingClientRect().right + 0.5).map(e => e.textContent));
    if (clipped.length) problems.push(`${tag}: abgeschnitten ${clipped.join(", ")}`);
    if (errors.length) problems.push(`${tag}: ${errors.join(" | ")}`);
    await ctx.close();
  }
  assert.equal(problems.length, 0, problems.join("\n"));
});

/* GPT 2 S1 (HQ #17 7498485657): Auf schmalen Bildschirmen ist die Nummer vergrößert (scale 1.3). Die unsichtbare
   Tippfläche eines später gezeichneten Knotens überdeckte dabei den Rand der Nummer „2“ von PvM – ein Tipp dort
   wählte PvM 3 (reproduziert bei 320 px Touch und im Mini-Fenster 470 px). Geprüft wird jetzt für alle 27 Knoten:
   jeder Rasterpunkt auf sichtbarem Icon und Nummer führt zum eigenen Knoten, und echte Taps/Klicks an genau den
   Stellen, an denen eine fremde Tippfläche oben liegt, wählen die eigene Stufe. */
test("Skilltree S1: Icon und Nummer wählen immer den eigenen Knoten (Desktop, 390/320 Touch, Mini 470/360)", { skip }, async () => {
  const problems = []; const rawByTag = {};
  for (const [path, width, height, touch] of [["/#skilltree", 1440, 900, false], ["/?skill=pvp-6,yohara-1#skilltree", 390, 844, true],
    ["/?lang=en&skill=pvm-5#skilltree", 320, 700, true], ["/?mini=skill&skill=pvm-9,pvp-9,yohara-9#skilltree", 470, 800, false], ["/?mini=skill#skilltree", 360, 640, true]]) {
    const tag = `${width}px${touch ? " Touch" : ""}${path.includes("mini") ? " Mini" : ""}`;
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: "de-DE" });
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto(base + path, { waitUntil: "load" }); await page.waitForTimeout(300);
    const center = async () => { await page.evaluate(() => document.getElementById("st-svg").scrollIntoView({ block: "center" })); await page.waitForTimeout(150); };
    await center();
    const scan = await page.evaluate(() => {
      const wrong = [], raw = []; let n = 0;
      for (const g of document.querySelectorAll("#st-svg .st-node")) for (const el of [g.querySelector(".st-ring"), g.querySelector(".st-badge rect")]) {
        const r = el.getBoundingClientRect(), round = el.classList.contains("st-ring");
        for (let fx = 0.02; fx < 1; fx += 0.06) for (let fy = 0.02; fy < 1; fy += 0.06) {
          if (round && (fx - .5) ** 2 + (fy - .5) ** 2 > 0.24) continue;
          const x = r.x + fx * r.width, y = r.y + fy * r.height, top = document.elementFromPoint(x, y); n++;
          if (stNodeAt(top, x, y) !== g) wrong.push(`${g.dataset.b}${+g.dataset.i + 1}`);
          if (top?.closest(".st-node") !== g && raw.filter(p => p.b === g.dataset.b && p.i === +g.dataset.i).length < 5) raw.push({ b: g.dataset.b, i: +g.dataset.i, x, y });
        }
      }
      return { n, wrong, raw };
    });
    rawByTag[tag] = scan.raw.map(p => `${p.b}${p.i + 1}`);
    if (scan.n < 10000) problems.push(`${tag}: nur ${scan.n} Prüfpunkte`);
    if (scan.wrong.length) problems.push(`${tag}: ${scan.wrong.length} Punkte führen zu fremdem Knoten (${[...new Set(scan.wrong)].join(", ")})`);
    for (const p of scan.raw) {
      await page.evaluate(() => stSelect({ pvm: 0, pvp: 0, yohara: 0 }, true)); await center(); await page.waitForTimeout(500);
      if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(150);
      const sel = await page.evaluate(() => stSel);
      if (sel[p.b] !== p.i + 1) problems.push(`${tag}: ${touch ? "Tap" : "Klick"} auf ${p.b} ${p.i + 1} wählt ${JSON.stringify(sel)}`);
    }
    if (errors.length) problems.push(`${tag}: ${errors.join(" | ")}`);
    await ctx.close();
  }
  // Gegenprobe: Die Überdeckung besteht tatsächlich (sonst wäre der Tap-Teil wirkungslos), auf dem Desktop nicht
  assert.deepEqual(rawByTag["1440px"], [], "Desktop ohne Überdeckung");
  for (const tag of ["320px Touch", "470px Mini"]) assert.ok(rawByTag[tag].includes("pvm2"), `${tag}: Überdeckung PvM 2 erwartet`);
  assert.equal(problems.length, 0, problems.join("\n"));
});

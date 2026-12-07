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

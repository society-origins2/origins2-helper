/* End-to-End-Test: echte Formulare der Seite im Headless-Browser
   → Formular-Worker (läuft hier in Node) → simulierter Discord-Webhook.
   Es wird nichts ins Internet geschickt: alle fremden Adressen sind blockiert.

   Ausführen:  npm run test:e2e   (braucht Playwright + Chromium; fehlt es, wird übersprungen) */
import test, { before, after, describe } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../worker/forms-worker.js";
import { HOOKS, mockDiscord } from "./helpers.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://forms.test";
let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
let server, base, browser, discord;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(4000)]);
const png = name => ({ name, mimeType: "image/png", buffer: PNG });

async function page({ configured = true } = {}) {
  const ctx = await browser.newContext({ locale: "de-DE" });
  // Alles außer der lokalen Seite und dem Test-Worker blockieren (kein Discord, kein Supabase, kein Zähler)
  await ctx.route(url => !url.href.startsWith(base) && !url.href.startsWith(API), r => r.abort());
  if (configured) {
    await ctx.route(url => url.href.startsWith(base + "/js/forms-api.js"), async r => {
      const src = await readFile(join(ROOT, "js/forms-api.js"), "utf8");
      await r.fulfill({ contentType: "text/javascript", body: src.replace('const FORMS_API_URL = "";', `const FORMS_API_URL = "${API}";`) });
    });
  }
  ctx.requests = [];
  await ctx.route(url => url.href.startsWith(API), async r => {
    const req = r.request();
    ctx.requests.push(req.url());
    const headers = { ...req.headers(), origin: base, "cf-connecting-ip": "203.0.113." + ctx.requests.length };
    const res = await worker.fetch(new Request(req.url(), { method: req.method(), headers, body: req.method() === "POST" ? req.postDataBuffer() : undefined }),
      { ...HOOKS, ALLOWED_ORIGINS: base });
    await r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
  });
  const p = await ctx.newPage();
  p.ctx = ctx;
  p.errors = [];
  p.on("pageerror", e => p.errors.push(e.message));
  return p;
}

describe("Formulare im Browser → Worker → simulierter Discord", { skip: !chromium && "Playwright nicht installiert" }, () => {
  before(async () => {
    server = createServer(async (req, res) => {
      try {
        const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
        const file = join(ROOT, path.endsWith("/") ? path + "index.html" : path);
        if (!file.startsWith(ROOT)) throw new Error("outside");
        const data = await readFile(file);
        res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" }); res.end(data);
      } catch { res.writeHead(404); res.end(); }
    });
    await new Promise(r => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch();
    discord = mockDiscord();
  });
  after(async () => { discord && discord.restore(); await browser?.close(); server?.close(); });

  test("ohne Worker-Adresse: Formular meldet „gleich startklar“, nichts wird gesendet", async () => {
    const p = await page({ configured: false });
    await p.goto(base + "/index.html");
    await p.evaluate(() => openFeedback());
    await p.fill("#fb-text", "Das ist ein Test ohne Worker.");
    await p.click("#feedback-submit");
    await p.waitForFunction(() => document.getElementById("feedback-error").textContent.length > 0);
    assert.match(await p.textContent("#feedback-error"), /startklar/);
    assert.equal(p.ctx.requests.length, 0);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Bugs & Ideen mit Screenshot", async () => {
    const before = discord.calls.length;
    const p = await page();
    await p.goto(base + "/index.html#upp-rechner");
    await p.evaluate(() => openFeedback());
    await p.fill("#fb-text", "Im Upp-Rechner fehlt eine Stufe @everyone");
    await p.setInputFiles("#fb-shot", png("bildschirm.png"));
    await p.waitForTimeout(3100);                       // Mindest-Ausfüllzeit
    await p.click("#feedback-submit");
    await p.waitForSelector("#feedback-done:not([hidden])");
    const c = discord.calls.at(-1);
    assert.equal(discord.calls.length, before + 1);
    assert.equal(c.url, HOOKS.WEBHOOK_FEEDBACK);
    assert.equal(c.payload.embeds[0].fields[0].value, "Upp-Kalkulator");
    assert.ok(!c.payload.embeds[0].description.includes("@everyone"));
    assert.equal(c.files[0].name, "screenshot.png");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Promoter-Bewerbung", async () => {
    const p = await page();
    await p.goto(base + "/index.html");
    await p.evaluate(() => openApply());
    await p.fill("#ap-ingame", "Krieger");
    await p.fill("#ap-discord", "krieger_dc");
    await p.fill("#ap-url", "https://kick.com/krieger");
    await p.fill("#ap-code", "krieger1");
    await p.setInputFiles("#ap-shot", png("ich.png"));
    await p.waitForTimeout(3100);
    await p.click("#apply-submit");
    await p.waitForSelector("#apply-done:not([hidden])");
    const c = discord.calls.at(-1);
    assert.equal(c.url, HOOKS.WEBHOOK_PROMOTER);
    assert.equal(c.payload.embeds[0].fields[2].value, "KRIEGER1");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Helfer-Bewerbung", async () => {
    const p = await page();
    await p.goto(base + "/index.html#team");
    await p.evaluate(() => openHelper());
    await p.fill("#hp-ingame", "Schami");
    await p.fill("#hp-discord", "schami_dc");
    await p.selectOption("#hp-age", "18+");
    await p.fill("#hp-since", "Server-Start");
    await p.click('#hp-tasks label:has(input[value="data"])');      // so klickt auch ein Mensch
    await p.click('#hp-langs label:has(input[value="Deutsch"])');
    await p.setInputFiles("#hp-shot", png("char.png"));
    await p.check("#hp-consent");
    await p.waitForTimeout(5100);
    await p.click("#helper-submit");
    await p.waitForSelector("#helper-done:not([hidden])");
    const c = discord.calls.at(-1);
    assert.equal(c.url, HOOKS.WEBHOOK_HELPER);
    const byName = Object.fromEntries(c.payload.embeds[0].fields.map(f => [f.name, f.value]));
    assert.equal(byName["Möchte helfen bei"], "Screenshots & Daten sammeln");
    assert.equal(byName["Alter"], "18+");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Wiki-Sammelstelle: 12 Screenshots → 2 Discord-Nachrichten", async () => {
    const before = discord.calls.length;
    const p = await page();
    await p.goto(base + "/wiki-sammeln/index.html");
    await p.waitForFunction(() => document.querySelectorAll("#ws-pack option[value]:not([value=''])").length > 0);
    const pack = await p.$eval("#ws-pack option[value]:not([value=''])", o => o.value);
    await p.selectOption("#ws-pack", pack);
    await p.fill("#ws-who", "Akrios");
    await p.setInputFiles("#ws-files", Array.from({ length: 12 }, (_, i) => png(`wiki-${i + 1}.png`)));
    await p.check("#ws-consent");
    await p.waitForTimeout(2100);
    await p.click("#ws-submit");
    await p.waitForSelector("#ws-ok:not([hidden])", { timeout: 15000 });
    const sent = discord.calls.slice(before);
    assert.equal(sent.length, 2);
    assert.ok(sent.every(c => c.url === HOOKS.WEBHOOK_WIKI));
    assert.equal(sent[0].files.length, 10);
    assert.equal(sent[0].payload.embeds[0].fields[2].value, "12");
    assert.deepEqual(sent[1].files.map(f => f.name), ["bild-11.png", "bild-12.png"]);
    assert.match(sent[1].payload.content, /^↳ Teil 2\/2 – Akrios/);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Wiki-Sammelstelle: Icon-Namen", async () => {
    const p = await page();
    await p.goto(base + "/wiki-sammeln/index.html");
    await p.waitForFunction(() => window.wsIconApi);
    await p.evaluate(() => window.wsIconApi.ready);
    await p.evaluate(() => window.wsIconApi.send([{ id: "icon-001", name: "Testname" }, { id: "icon-002", skip: true }], "Akrios"));
    const c = discord.calls.at(-1);
    assert.equal(c.url, HOOKS.WEBHOOK_WIKI);
    assert.match(c.payload.embeds[0].description, /^`icon-001` → \*\*Testname\*\*/);
    assert.match(c.payload.embeds[0].description, /`icon-002` → 🚫 \*\*nicht benötigt/);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Übersetzer-Tool: Datei direkt senden", async () => {
    const p = await page();
    await p.goto(base + "/uebersetzen/index.html");
    await p.fill("#tr-who", "Akrios");
    await p.evaluate(() => { state.who = "Akrios"; state.entries[ITEMS[0].id] = { en: "Test Name" }; });
    await p.click("#tr-send");
    await p.waitForFunction(() => /./.test(document.getElementById("tr-msg").textContent));
    const c = discord.calls.at(-1);
    assert.equal(c.url, HOOKS.WEBHOOK_TRANSLATION);
    const file = JSON.parse(c.files[0].text);
    assert.equal(file.von, "Akrios");
    assert.equal(file.items[0].en.neu, "Test Name");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });
});

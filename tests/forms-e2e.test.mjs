/* End-to-End-Test: echte Formulare der Seite im Headless-Browser
   → Formular-Worker (läuft hier in Node) → simulierter Discord-Webhook.
   Es wird nichts ins Internet geschickt: alle fremden Adressen sind blockiert.
   Supabase und Cloudflare Turnstile werden im Browser simuliert (keine echten Aufrufe).
   Alle Formulare laufen zweimal: ohne und mit Turnstile.

   Ausführen:  npm run test:e2e   (braucht Playwright + Chromium; fehlt es, wird übersprungen) */
import test, { before, after, describe } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import realWorker from "../worker/forms-worker.js";
import openWorker from "./worker-open.mjs";   // Kopie mit allen Formularen offen (Regression der Bausteine)
import { HOOKS, TURNSTILE_OK, mockDiscord } from "./helpers.mjs";
import { instrument } from "./e2e-artifacts.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://forms.test";
let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
let server, base, browser, discord, ipNo = 0;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(4000)]);
const png = name => ({ name, mimeType: "image/png", buffer: PNG });

/* Ersatz für Cloudflares Turnstile-Skript: liefert nach kurzer Zeit ein Test-Token */
/* Ersatz für Cloudflares Turnstile-Skript. Streng wie das Original:
   execute() ohne vorheriges reset() nach einem Token → Fehler; jedes Token ist anders.
   mode: "ok" | "bad" (Token wird abgelehnt) | "throw" (render wirft) | "silent" (antwortet nie) */
const FAKE_TURNSTILE = mode => `window.turnstile = {
  n: 0, busy: false, used: false,
  render(el, o) { if (${JSON.stringify(mode)} === "throw") throw new Error("render kaputt"); this.o = o; return "w1"; },
  reset() { this.used = false; this.busy = false; },
  execute() {
    if (this.busy || this.used) { setTimeout(() => this.o["error-callback"]("already-executed"), 0); return; }
    if (${JSON.stringify(mode)} === "silent") return;
    this.busy = true;
    const tok = ${JSON.stringify(mode)} === "bad" ? "gefaelschtes-token" : "${TURNSTILE_OK}-" + (++this.n) + "-" + Math.random().toString(36).slice(2);
    setTimeout(() => { this.busy = false; this.used = true; this.o.callback(tok); }, 40);
  }
};`;
/* Simuliertes Supabase (nur im Browser, es geht nichts an den echten Dienst) */
const PFAD_ROW = pfad => [{ pfad, geprueft: false, offen: ["Wie heißt der Boss?"], daten: [] }];
async function fakeSupabase(r) {
  const u = new URL(r.request().url());
  let data = [];
  if (u.pathname.includes("/rpc/")) data = "ok";
  else if (u.pathname.endsWith("/wiki_seiten") && u.searchParams.get("pfad")) data = PFAD_ROW(u.searchParams.get("pfad").replace(/^eq\./, ""));
  await r.fulfill({ contentType: "application/json", body: JSON.stringify(data) });
}

/* real = true: echte Einstellungen der Seite (Phase 1: alles geschlossen) und echter Worker.
   Sonst: alle Formulare, Bewerbungen und die Sammelstelle für den Test geöffnet. */
async function page({ configured = true, turnstile = false, noLocalWait = false, fastTimeouts = false, real = false } = {}) {
  const worker = real ? realWorker : openWorker;
  const ctx = await browser.newContext({ locale: "de-DE" });
  // Alles außer der lokalen Seite und dem Test-Worker blockieren (kein Discord, kein Zähler)
  await ctx.route(url => !url.href.startsWith(base) && !url.href.startsWith(API), r => r.abort());
  await ctx.route(url => url.hostname.endsWith(".supabase.co"), r => { ctx.supabase.push(r.request().url()); return fakeSupabase(r); });
  if (turnstile && turnstile !== "abort") await ctx.route(url => url.href.startsWith("https://challenges.cloudflare.com/turnstile/v0/api.js"), r => r.fulfill({ contentType: "text/javascript", body: FAKE_TURNSTILE(turnstile === true ? "ok" : turnstile) }));
  if (configured) {
    await ctx.route(url => url.href.startsWith(base + "/js/forms-api.js"), async r => {
      let src = (await readFile(join(ROOT, "js/forms-api.js"), "utf8")).replace('const FORMS_API_URL = "";', `const FORMS_API_URL = "${API}";`);
      if (turnstile) src = src.replace('const FORMS_TURNSTILE_SITEKEY = "";', 'const FORMS_TURNSTILE_SITEKEY = "1x00000000000000000000AA";');
      if (noLocalWait) src = src.replace(/const FORMS_MIN_FILL_MS = \{[^}]*\};/, "const FORMS_MIN_FILL_MS = {};");
      if (fastTimeouts) src = src.replace("FORMS_TS_LOAD_MS = 15000, FORMS_TS_TOKEN_MS = 60000", "FORMS_TS_LOAD_MS = 1500, FORMS_TS_TOKEN_MS = 1500");
      if (!real) {
        const flags = /const FORMS_ENABLED = \{[^}]*\};/;
        assert.match(src, flags); assert.match(src, /const APPLICATIONS_ENABLED = false;/);
        src = src.replace(flags, m => m.replace(/false/g, "true")).replace("const APPLICATIONS_ENABLED = false;", "const APPLICATIONS_ENABLED = true;");
      }
      await r.fulfill({ contentType: "text/javascript", body: src });
    });
  }
  if (!real) await ctx.route(url => url.href.startsWith(base + "/wiki-sammeln/wiki-config.js"), async r => {
    const src = await readFile(join(ROOT, "wiki-sammeln/wiki-config.js"), "utf8");
    assert.match(src, /const WIKI_OPEN = false;/);
    await r.fulfill({ contentType: "text/javascript", body: src.replace("const WIKI_OPEN = false;", "const WIKI_OPEN = true;") });
  });
  ctx.requests = [];
  ctx.supabase = [];
  await ctx.route(url => url.href.startsWith(API), async r => {
    const req = r.request();
    ctx.requests.push(req.url());
    const headers = { ...req.headers(), origin: base, "cf-connecting-ip": "203.0." + Math.floor(++ipNo / 250) + "." + (ipNo % 250) };
    const res = await worker.fetch(new Request(req.url(), { method: req.method(), headers, body: req.method() === "POST" ? req.postDataBuffer() : undefined }),
      { ...HOOKS, ALLOWED_ORIGINS: base, ...(real ? {} : { FEEDBACK_OPEN: "1" }), ...(turnstile ? { TURNSTILE_SECRET: "test-secret" } : {}) });
    await r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
  });
  const p = await ctx.newPage();
  p.ctx = ctx;
  p.errors = [];
  p.on("pageerror", e => p.errors.push(e.message));
  return p;
}

/* Wartet auf Erfolg ODER Fehlermeldung – bei Fehler sofort mit dem Text abbrechen */
async function waitDone(p, form) {
  await p.waitForFunction(f => !document.getElementById(f + "-done").hidden || document.getElementById(f + "-error").textContent.trim(), form, { timeout: 20000 });
  assert.equal((await p.textContent(`#${form}-error`)).trim(), "", "Formular meldet Fehler (Anfragen: " + p.ctx.requests.length + ")");
}
const FOOTER = "Angabe aus dem Formular – nicht mit der Datenbank abgeglichen";
const waitCalls = async n => { for (let i = 0; i < 100 && discord.calls.length < n; i++) await new Promise(r => setTimeout(r, 50)); };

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
    browser = instrument(await chromium.launch());
    // simulierte siteverify-Prüfung: nur echte Test-Tokens, jedes nur einmal, hostname der Testseite
    const seen = new Set();
    discord = mockDiscord(undefined, { hostname: "127.0.0.1", turnstile: v => {
      const ok = String(v.response).startsWith(TURNSTILE_OK + "-") && !seen.has(v.response);
      seen.add(v.response); return ok;
    } });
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

  test("Turnstile lehnt ab: verständliche Meldung, nichts gesendet", async () => {
    const before = discord.calls.length;
    const p = await page({ turnstile: "bad" });
    await p.goto(base + "/index.html");
    await p.evaluate(() => openFeedback());
    await p.fill("#fb-text", "Das ist ein Test mit falschem Token.");
    await p.waitForTimeout(3100);
    await p.click("#feedback-submit");
    await p.waitForFunction(() => document.getElementById("feedback-error").textContent.length > 0);
    assert.match(await p.textContent("#feedback-error"), /Sicherheitsprüfung/);
    assert.equal(discord.calls.length, before);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Server meldet „zu schnell“: Seite wartet und sendet selbst erneut (nichts geht verloren)", async () => {
    const before = discord.calls.length;
    const p = await page({ noLocalWait: true });
    await p.goto(base + "/index.html");
    await p.evaluate(() => openFeedback());
    await p.fill("#fb-text", "Sofort abgeschickt, ohne zu warten.");
    await p.click("#feedback-submit");                                // sofort: Worker antwortet too_fast
    await p.waitForSelector("#feedback-done:not([hidden])", { timeout: 10000 });
    assert.equal(p.ctx.requests.length, 2);                            // 1× abgewiesen, 1× angenommen
    assert.equal(discord.calls.length, before + 1);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Turnstile: parallele Sendungen bekommen je ein eigenes Token, keine hängt", async () => {
    const before = discord.calls.length, checks = discord.verifications.length;
    const p = await page({ turnstile: true });
    await p.goto(base + "/wiki-sammeln/index.html");
    const results = await p.evaluate(() => Promise.all([1, 2, 3, 4].map(n =>
      formsSend("wiki-event", { kind: "release", who: "Akrios", pack: "Paket " + n }))));
    assert.deepEqual(results.map(r => r.ok), [true, true, true, true]);
    assert.equal(discord.calls.length, before + 4);
    const tokens = discord.verifications.slice(checks).map(v => v.response);
    assert.equal(new Set(tokens).size, 4);
    assert.deepEqual(discord.calls.slice(before).map(c => c.payload.embeds[0].fields[0].value).sort(), ["Paket 1", "Paket 2", "Paket 3", "Paket 4"]);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  for (const [mode, what] of [["abort", "Skript lädt nicht"], ["throw", "Widget lässt sich nicht anlegen"], ["silent", "Widget antwortet nie"]]) {
    test(`Turnstile-Fehler (${what}): Meldung statt Hängen, nichts gesendet, nächster Versuch läuft wieder`, async () => {
      const before = discord.calls.length;
      const p = await page({ turnstile: mode, fastTimeouts: true });
      await p.goto(base + "/wiki-sammeln/index.html");
      const t0 = Date.now();
      const r = await p.evaluate(() => Promise.all([formsSend("wiki-event", { kind: "release", who: "A", pack: "P1" }),
                                                    formsSend("wiki-event", { kind: "release", who: "A", pack: "P2" })]));
      assert.ok(Date.now() - t0 < 8000, "zu langsam: " + (Date.now() - t0));
      assert.deepEqual(r.map(x => x.error), ["captcha", "captcha"]);
      assert.match(r[0].message, /Sicherheitsprüfung/);
      assert.equal(p.ctx.requests.length, 0);                         // nichts an den Worker
      assert.equal(discord.calls.length, before);
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });
  }

  for (const turnstile of [false, true]) describe(turnstile ? "mit Turnstile" : "ohne Turnstile", () => {
    let checks = 0;
    before(() => { checks = discord.verifications.length; });
    after(() => {
      // mit Turnstile wird jede Sendung einzeln bei (simuliertem) Cloudflare geprüft, ohne nie
      if (turnstile) assert.equal(discord.verifications.length - checks, 11, "eine Prüfung je Sendung (Upload = 2 Teile)");
      else assert.equal(discord.verifications.length, checks);
    });
    test("Bugs & Ideen mit Screenshot", async () => {
      const before = discord.calls.length;
      const p = await page({ turnstile });
      await p.goto(base + "/index.html#upp-rechner");
      await p.evaluate(() => openFeedback());
      await p.fill("#fb-text", "Im Upp-Rechner fehlt eine Stufe @everyone");
      await p.setInputFiles("#fb-shot", png("bildschirm.png"));
      await p.waitForTimeout(3100);                       // Mindest-Ausfüllzeit
      await p.click("#feedback-submit");
      await waitDone(p, "feedback");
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
      const p = await page({ turnstile });
      await p.goto(base + "/index.html");
      await p.evaluate(() => openApply());
      // Der Dialog setzt den Fokus nach 50 ms auf das erste Feld – erst danach ausfüllen, sonst landet
      // Text unter Last im falschen Feld (Ursache des seltenen Fehlschlags „Bitte alle Felder ausfüllen“)
      await p.waitForFunction(() => document.activeElement && document.activeElement.id === "ap-ingame");
      await p.fill("#ap-ingame", "Krieger");
      await p.fill("#ap-discord", "krieger_dc");
      await p.fill("#ap-url", "https://kick.com/krieger");
      await p.fill("#ap-code", "krieger1");
      await p.setInputFiles("#ap-shot", png("ich.png"));
      await p.waitForTimeout(3100);
      await p.click("#apply-submit");
      await waitDone(p, "apply");
      const c = discord.calls.at(-1);
      assert.equal(c.url, HOOKS.WEBHOOK_PROMOTER);
      assert.equal(c.payload.embeds[0].fields[2].value, "KRIEGER1");
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });

    test("Helfer-Bewerbung", async () => {
      const p = await page({ turnstile });
      await p.goto(base + "/index.html#team");
      await p.evaluate(() => openHelper());
      // Der Dialog setzt den Fokus nach 50 ms auf das erste Feld – erst danach ausfüllen, sonst landet
      // Text unter Last im falschen Feld (Ursache des seltenen Fehlschlags „Bitte alle Felder ausfüllen“)
      await p.waitForFunction(() => document.activeElement && document.activeElement.id === "hp-ingame");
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
      await waitDone(p, "helper");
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
      const p = await page({ turnstile });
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
      const p = await page({ turnstile });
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
      const p = await page({ turnstile });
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

    test("Wiki-Sammelstelle: Paket übernehmen und freigeben", async () => {
      const before = discord.calls.length;
      const p = await page({ turnstile });
      await p.goto(base + "/wiki-sammeln/index.html");
      await p.click("#ws-open");
      const pfad = await p.getAttribute("[data-take]", "data-take");
      await p.click(`[data-take="${pfad}"]`);
      await p.fill("#ws-take-who", "Akrios");
      await p.check("#ws-take-consent");
      await p.click("#ws-take-go");
      await waitCalls(before + 1);
      await p.click(`[data-release="${pfad}"]`);                       // 1. Klick: nachfragen
      await p.click(`[data-release="${pfad}"]`);                       // 2. Klick: freigeben
      await waitCalls(before + 2);
      const [take, release] = discord.calls.slice(before).map(c => c.payload.embeds[0]);
      assert.match(take.title, /übernommen/i);
      assert.match(release.title, /freigegeben/i);
      assert.ok([take, release].every(e => e.footer.text === FOOTER));
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });

    test("Wiki-Sammelstelle: Kommentar und Antwort auf offene Frage", async () => {
      const before = discord.calls.length;
      const p = await page({ turnstile });
      await p.goto(base + "/wiki-sammeln/index.html");
      await p.click("#ws-open");
      const pfad = await p.getAttribute("[data-take]", "data-take");
      await p.evaluate(pf => openData(pf), pfad);
      await p.waitForSelector(".wq-card [data-toggle]");
      // Kommentar
      await p.fill("#ws-c-who", "Akrios");
      await p.selectOption("#ws-c-art", "korrektur");
      await p.fill("#ws-c-stelle", "Drops");
      await p.fill("#ws-c-text", "Der Drop fehlt @here");
      await p.check("#ws-c-consent");
      await p.click("#ws-c-go");
      await p.waitForSelector("#ws-c-ok:not([hidden])");
      await waitCalls(before + 1);
      // Antwort
      await p.fill("#wq-who", "Akrios");
      await p.check("#wq-consent");
      await p.click(".wq-card [data-toggle]");
      await p.fill(".wq-card textarea", "Er heißt Testboss.");
      await p.click(".wq-card [data-send]");
      await waitCalls(before + 2);
      const [comment, answer] = discord.calls.slice(before).map(c => c.payload.embeds[0]);
      const text = comment.fields.find(f => f.name === "Text").value;
    assert.ok(text.includes("Der Drop fehlt") && !text.includes("@here"));
    assert.equal(comment.fields.find(f => f.name === "Bezug").value, "Drops");
      assert.ok(JSON.stringify(answer).includes("Wie heißt der Boss?"));
      assert.ok(JSON.stringify(answer).includes("Er heißt Testboss."));
      assert.ok([comment, answer].every(e => e.footer.text === FOOTER));
      assert.ok(discord.calls.slice(before).every(c => c.url === HOOKS.WEBHOOK_WIKI));
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });

  });

  /* LEG-01 Phase 1: echte Einstellungen der Seite, Worker-Adresse gesetzt (wie nach PR #3) */
  describe("Phase 1: nur auf Einladung (echte Einstellungen)", () => {
    const visible = (p, sel) => p.$$eval(sel, els => els.filter(e => e.offsetParent !== null || getComputedStyle(e).position === "fixed" && getComputedStyle(e).display !== "none").length);

    test("Hauptseite: keine Bewerbungs-Knöpfe, keine Übersetzer-Links, Hinweis auf Einladung", async () => {
      for (const size of [{ width: 1600, height: 1000 }, { width: 390, height: 844 }]) {
        const p = await page({ real: true });
        await p.setViewportSize(size);
        await p.goto(base + "/index.html");
        await p.waitForFunction(() => document.getElementById("team-list") && typeof APPLICATIONS_ENABLED !== "undefined");
        assert.equal(await p.evaluate(() => document.documentElement.classList.contains("apps-on")), false);
        assert.equal(await visible(p, "[data-open-apply], [data-open-helper], .apps-only"), 0, "Bewerbungs-Knöpfe sichtbar (" + size.width + ")");
        assert.equal(await p.$$eval('a[href*="uebersetzen"]', els => els.length), 0, "öffentlicher Link zum Übersetzer");
        assert.equal(await p.$$eval('a[href*="wiki-sammeln"]', els => els.length), 0, "öffentlicher Link zur Sammelstelle");
        if (size.width >= 1600) assert.match(await p.textContent(".fb-side .apps-off-only"), /persönlich eingeladene Freunde/);
        // Team: nur Personen mit Zustimmung (public: true), keine „Helfer werden“-Karte
        await p.evaluate(() => showView && showView("team"));
        const names = await p.$$eval("#team-list .tm-name", els => els.map(e => e.textContent));
        const allowed = await p.evaluate(() => TEAM_MEMBERS.filter(m => m.public === true).map(m => m.name));
        assert.deepEqual(names, allowed);
        // E8 (Projektleitung 2026-12-06): genau diese drei, Zustimmung liegt vor
        assert.deepEqual(names, ["xZcRiTiCaLZz", "Lucid", "Akrios"]);
        assert.equal(await p.$$eval("#team-list .tm-join", els => els.length), 0);
        // Kopfbereich: nur Figuren von Personen mit Zustimmung
        const heroShown = await p.$$eval("[data-team-member]", els => els.filter(e => getComputedStyle(e).display !== "none").map(e => e.dataset.teamMember));
        for (const n of heroShown) assert.ok(allowed.includes(n), n + " ohne Zustimmung im Kopfbereich");
        if (size.width >= 1600) assert.deepEqual([...heroShown].sort(), ["Akrios", "Lucid"], "Figuren im Kopfbereich");
        // Direkt aufgerufene Dialoge öffnen sich nicht
        await p.evaluate(() => { openApply(); openHelper(); });
        assert.equal(await p.evaluate(() => document.getElementById("apply-dialog").hidden && document.getElementById("helper-dialog").hidden), true);
        assert.deepEqual(p.errors, []);
        await p.ctx.close();
      }
    });

    test("Direktlink #helfer-werden öffnet keine Bewerbung", async () => {
      const p = await page({ real: true });
      await p.goto(base + "/index.html#helfer-werden");
      await p.waitForTimeout(600);
      assert.equal(await p.evaluate(() => document.getElementById("helper-dialog").hidden), true);
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });

    test("Feedback ist noch nicht freigeschaltet: Hinweis, keine Anfrage", async () => {
      const p = await page({ real: true });
      await p.goto(base + "/index.html");
      await p.evaluate(() => openFeedback());
      await p.fill("#fb-text", "Das ist ein Test in Phase 1.");
      await p.click("#feedback-submit");
      await p.waitForFunction(() => document.getElementById("feedback-error").textContent.length > 0);
      assert.match(await p.textContent("#feedback-error"), /startklar/);
      await p.waitForTimeout(300);
      assert.equal(p.ctx.requests.length, 0);
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });

    test("Wiki-Sammelstelle geschlossen: Hinweis, keine Supabase- und keine Worker-Anfrage", async () => {
      const p = await page({ real: true });
      await p.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("o2h.wikiClaims", JSON.stringify({ x: "Alt" })); localStorage.setItem("o2h.wikiWho", "Alt"); } });
      await p.goto(base + "/wiki-sammeln/index.html");
      await p.waitForFunction(() => document.getElementById("ws-closed") && !document.getElementById("ws-closed").hidden);
      assert.match(await p.textContent("#ws-closed"), /eingeladene Freunde/);
      await p.waitForTimeout(800);
      // Nichts wirkt bedienbar: keine Übernehmen-/Daten-Knöpfe, Senden- und Icon-Bereich ausgeblendet
      assert.equal(await p.$$eval("[data-take], [data-view]", els => els.length), 0, "Übernehmen/Daten-Knöpfe trotz geschlossener Sammelstelle");
      assert.equal(await visible(p, "#ws-send, .ws-icons-bar, #wi-open"), 0, "Senden/Icons sichtbar");
      // Alte, im Browser gespeicherte Namen werden entfernt
      assert.deepEqual(await p.evaluate(() => [localStorage.getItem("o2h.wikiClaims"), localStorage.getItem("o2h.wikiWho")]), [null, null]);
      // Versuch über die Oberfläche: Daten öffnen, Paket übernehmen, Icons öffnen – keine Dialoge
      await p.evaluate(() => { for (const f of [() => openData(ALL_LEAVES[0].p), () => openTake(ALL_LEAVES[0].p), () => document.getElementById("wi-open").click()]) try { f(); } catch {} });
      await p.waitForTimeout(300);
      assert.equal(await p.$$eval("dialog[open], .modal:not([hidden])", els => els.length), 0, "Dialog geöffnet");
      assert.deepEqual(p.ctx.supabase, [], "Supabase wurde kontaktiert");
      assert.equal(p.ctx.requests.length, 0, "Worker wurde kontaktiert");
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });

    test("Übersetzer: Senden abgeschaltet, keine Anfrage", async () => {
      const p = await page({ real: true });
      await p.goto(base + "/uebersetzen/index.html");
      await p.fill("#tr-who", "Akrios");
      await p.evaluate(() => { state.who = "Akrios"; state.entries[ITEMS[0].id] = { en: "Test Name" }; });
      await p.click("#tr-send");
      await p.waitForFunction(() => /./.test(document.getElementById("tr-msg").textContent));
      assert.match(await p.textContent("#tr-msg"), /vorerst gesperrt.*in diesem Browser gespeichert/);
      assert.equal(p.ctx.requests.length, 0);
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    });
  });
});

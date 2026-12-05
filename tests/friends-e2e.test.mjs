/* LEG-01 Phase 2 – End-to-End im Headless-Browser:
   Discord-Anmeldung (simuliert) → Freundes-Bereiche (Wiki-Sammelstelle, Übersetzer)
   → ECHTER Formular-Worker mit echter Token-Prüfung (ES256 über simuliertes JWKS)
   → simulierter Discord-Webhook.

   Es geht nichts ins Internet: Supabase (Auth, REST, RPC) wird im Browser simuliert,
   der Worker spricht mit einem simulierten JWKS/RPC, Discord ist simuliert.
   Die Seite läuft mit einer Testkopie der Einstellungen: Anmeldung an,
   Sammelstelle offen, nur die Freundes-Formulare frei.

   Ausführen:  npm run test:e2e   (braucht Playwright + Chromium; fehlt es, wird übersprungen) */
import test, { before, after, describe } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import realWorker from "../worker/forms-worker.js";
import { HOOKS, mockDiscord } from "./helpers.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://forms.test";
const WORKER_KEY = "sb_publishable_workertestschluessel";
let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch {}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(4000)]);
const png = name => ({ name, mimeType: "image/png", buffer: PNG });
const enc = new TextEncoder();
const b64u = b => Buffer.from(b).toString("base64url");
const VERIFIED = "Name aus der Freundesliste (angemeldet)";
const EVENT_VERIFIED = VERIFIED + " · Ereignis von der Seite gemeldet – nicht mit der Datenbank abgeglichen";

let server, base, browser, discord, SB, ES, ipNo = 0;
const ANNA = "11111111-1111-4111-8111-111111111111";   // Freundin
const FREMD = "22222222-2222-4222-8222-222222222222";  // angemeldet, aber nicht (mehr) auf der Liste
const FRIENDS = { [ANNA]: { anzeigename: "Anna", rolle: "freund" } };

async function sign(sub, { exp = 3600 } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const h = { alg: "ES256", typ: "JWT", kid: "e2e" };
  const p = { iss: SB + "/auth/v1", aud: "authenticated", role: "authenticated", sub, iat: now, exp: now + exp, is_anonymous: false, session_id: crypto.randomUUID() };
  const data = b64u(enc.encode(JSON.stringify(h))) + "." + b64u(enc.encode(JSON.stringify(p)));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, ES.privateKey, enc.encode(data)));
  return data + "." + b64u(sig);
}
const subOf = auth => { try { return JSON.parse(Buffer.from(String(auth).replace(/^Bearer /, "").split(".")[1], "base64url")).sub; } catch { return null; } };
async function session(sub) {
  const access_token = await sign(sub);
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "rt-" + sub.slice(0, 8),
    user: { id: sub, aud: "authenticated", role: "authenticated", app_metadata: { provider: "discord", providers: ["discord"] }, user_metadata: {}, created_at: new Date().toISOString() } };
}

/* Simuliertes Supabase im Browser. Bildet die Rechte der Migration nach:
   anon nur wiki_fortschritt; Tabellen/RPCs nur mit Token eines Freundes. */
function fakeSupabase(ctx) {
  return async r => {
    const req = r.request(), u = new URL(req.url()), h = req.headers();
    const log = { method: req.method(), path: u.pathname, search: u.search, auth: h.authorization || "", apikey: h.apikey || "", body: req.postData() || "" };
    ctx.sb.push(log);
    const hold = ctx.hold && ctx.hold(u);   // Test hält diese Antwort zurück (verspätete Antworten)
    if (hold) await hold;
    const json = (data, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
    const friend = FRIENDS[subOf(log.auth)];
    // --- Auth
    if (u.pathname === "/auth/v1/authorize") {
      ctx.authorize = u;
      const back = new URL(u.searchParams.get("redirect_to"));
      if (ctx.oauth === "deny") { back.searchParams.set("error", "access_denied"); back.searchParams.set("error_description", "Zugang nur fuer eingeladene Freunde"); }
      else back.searchParams.set("code", "e2e-code-" + ctx.oauth);
      return r.fulfill({ status: 302, headers: { location: back.href } });
    }
    if (u.pathname === "/auth/v1/token" && u.searchParams.get("grant_type") === "pkce") {
      const b = JSON.parse(log.body || "{}");
      ctx.pkce = b;
      if (!b.code_verifier || !String(b.auth_code).startsWith("e2e-code-")) return json({ error: "invalid_grant" }, 400);
      return json(await session(ctx.oauth === "fremd" ? FREMD : ANNA));
    }
    if (u.pathname === "/auth/v1/logout") return r.fulfill({ status: 204 });
    if (u.pathname === "/auth/v1/user") return subOf(log.auth) ? json((await session(subOf(log.auth))).user) : json({}, 401);
    // --- öffentlich: View ohne Namen
    if (u.pathname === "/rest/v1/wiki_fortschritt") {
      return json(ctx.leaves.map(p => ({ pfad: p, status: p === ctx.leaves[1] ? "arbeit" : "offen" })));
    }
    // --- ab hier nur Freunde (RLS / EXECUTE nur authenticated + ist_freund)
    if (u.pathname === "/rest/v1/rpc/freund_profil") return subOf(log.auth) ? json(FRIENDS[subOf(log.auth)] || null) : json({ message: "permission denied" }, 401);
    if (!friend) return json(u.pathname.startsWith("/rest/v1/rpc/") ? { message: "permission denied" } : [], u.pathname.startsWith("/rest/v1/rpc/") ? 401 : 200);
    if (u.pathname === "/rest/v1/wiki_pakete") return json(ctx.leaves.map(p => ({ pfad: p, status: p === ctx.leaves[1] ? "arbeit" : "offen", bearbeiter: p === ctx.leaves[1] ? "Bert" : null, bearbeiter_id: p === ctx.leaves[1] ? "33333333-3333-4333-8333-333333333333" : null })));
    if (u.pathname === "/rest/v1/wiki_seiten") {
      const pf = u.searchParams.get("pfad");
      return json(pf ? [{ pfad: pf.replace(/^eq\./, ""), geprueft: false, offen: ["Wie heißt der Boss?"], daten: [] }] : [{ pfad: ctx.leaves[0], geprueft: false, offen: ["Wie heißt der Boss?"] }]);
    }
    if (u.pathname === "/rest/v1/wiki_kommentare") return json([{ pfad: ctx.leaves[0], art: "kommentar", stelle: "Drops", name: "Bert", text: "Alter Kommentar", erstellt: new Date().toISOString(), erledigt: false }]);
    if (u.pathname.startsWith("/rest/v1/rpc/")) return json("ok");
    return json({ message: "unbekannt" }, 404);
  };
}

/* Testkopie der Einstellungen: Anmeldung an, Sammelstelle offen, nur Freundes-Formulare frei */
async function patchSettings(ctx, { login = true } = {}) {
  await ctx.route(url => url.href.startsWith(base + "/js/friends-config.js"), async r => {
    const src = await readFile(join(ROOT, "js/friends-config.js"), "utf8");
    assert.match(src, /const FRIENDS_LOGIN_ENABLED = false;/);
    await r.fulfill({ contentType: "text/javascript", body: login ? src.replace("const FRIENDS_LOGIN_ENABLED = false;", "const FRIENDS_LOGIN_ENABLED = true;") : src });
  });
  await ctx.route(url => url.href.startsWith(base + "/wiki-sammeln/wiki-config.js"), async r => {
    const src = await readFile(join(ROOT, "wiki-sammeln/wiki-config.js"), "utf8");
    assert.match(src, /const WIKI_OPEN = false;/);
    await r.fulfill({ contentType: "text/javascript", body: src.replace("const WIKI_OPEN = false;", "const WIKI_OPEN = true;") });
  });
  await ctx.route(url => url.href.startsWith(base + "/js/forms-api.js"), async r => {
    let src = (await readFile(join(ROOT, "js/forms-api.js"), "utf8")).replace('const FORMS_API_URL = "";', `const FORMS_API_URL = "${API}";`)
      .replace('const FORMS_TURNSTILE_SITEKEY = "";', 'const FORMS_TURNSTILE_SITEKEY = "1x00000000000000000000AA";')   // Turnstile an: Freunde brauchen es trotzdem nicht
      .replace(/const FORMS_MIN_FILL_MS = \{[^}]*\};/, "const FORMS_MIN_FILL_MS = {};");
    for (const f of ['"wiki-upload": false', '"wiki-event": false', '"wiki-icons": false', "translation: false"]) {
      assert.ok(src.includes(f), f); src = src.replace(f, f.replace("false", "true"));
    }
    await r.fulfill({ contentType: "text/javascript", body: src });
  });
}

async function page({ friend = null, oauth = "ok", login = true, settings = true } = {}) {
  const ctx = await browser.newContext({ locale: "de-DE" });
  ctx.sb = []; ctx.requests = []; ctx.oauth = oauth;
  ctx.leaves = [];
  await ctx.route(url => !url.href.startsWith(base) && !url.href.startsWith(API) && !url.hostname.endsWith(".supabase.co"), r => r.abort());
  await ctx.route(url => url.hostname.endsWith(".supabase.co"), fakeSupabase(ctx));
  if (settings) await patchSettings(ctx, { login });
  await ctx.route(url => url.href.startsWith(API), async r => {
    const req = r.request();
    ctx.requests.push({ url: req.url(), auth: req.headers().authorization || "" });
    const headers = { ...req.headers(), origin: base, "cf-connecting-ip": "198.51.100." + (++ipNo % 250) };
    const res = await realWorker.fetch(new Request(req.url(), { method: req.method(), headers, body: req.method() === "POST" ? req.postDataBuffer() : undefined }),
      { ...HOOKS, ALLOWED_ORIGINS: base, FRIENDS_OPEN: "1", SUPABASE_URL: SB, SUPABASE_PUBLISHABLE_KEY: WORKER_KEY, TURNSTILE_SECRET: "test-secret" });
    await r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
  });
  if (friend) {   // bereits angemeldet: Sitzung wie supabase-js sie speichert
    const s = await session(friend);
    await ctx.addInitScript(v => { if (!sessionStorage.getItem("e2e-seeded")) { localStorage.setItem("o2h.auth", v); sessionStorage.setItem("e2e-seeded", "1"); } }, JSON.stringify(s));
  }
  const p = await ctx.newPage();
  p.ctx = ctx; p.errors = [];
  p.on("pageerror", e => p.errors.push(e.message));
  p.on("console", m => { if (/eyJ[A-Za-z0-9_-]{10,}\./.test(m.text())) p.errors.push("Token in der Konsole"); });
  return p;
}
const authState = p => p.evaluate(() => window.FriendsAuth.ready.then(() => window.FriendsAuth.state().state));
const shown = (p, sel) => p.$$eval(sel, els => els.filter(e => e.offsetParent !== null).length);
const waitCalls = async n => { for (let i = 0; i < 200 && discord.calls.length < n; i++) await new Promise(r => setTimeout(r, 50)); };
const FREUNDES_DATEN = /^\/rest\/v1\/(wiki_pakete|wiki_seiten|wiki_kommentare|rpc\/(claim_paket|release_paket|kommentar_senden))$/;

describe("LEG-01 Phase 2: Freunde-Anmeldung im Browser", { skip: !chromium && "Playwright nicht installiert" }, () => {
  let restoreFetch;
  before(async () => {
    const cfg = await readFile(join(ROOT, "js/friends-config.js"), "utf8");
    SB = cfg.match(/FRIENDS_SUPABASE_URL = "([^"]+)"/)[1];
    ES = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = { ...(await crypto.subtle.exportKey("jwk", ES.publicKey)), kid: "e2e", alg: "ES256", use: "sig" };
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
    discord = mockDiscord(undefined, { hostname: "127.0.0.1", turnstile: () => false });   // Turnstile würde jede Sendung ablehnen
    // Worker-Seite: simuliertes JWKS und freund_profil (Node), dahinter Discord
    const inner = globalThis.fetch;
    globalThis.fetch = async (url, init = {}) => {
      const u = String(url);
      if (u === SB + "/auth/v1/.well-known/jwks.json") return new Response(JSON.stringify({ keys: [jwk] }));
      if (u === SB + "/rest/v1/rpc/freund_profil") {
        assert.equal(init.headers.apikey, WORKER_KEY);
        return new Response(JSON.stringify(FRIENDS[subOf(init.headers.Authorization)] || null));
      }
      if (u.includes(".supabase.co")) throw new Error("unerwartete Supabase-Adresse " + u);
      return inner(url, init);
    };
    restoreFetch = () => { globalThis.fetch = inner; };
  });
  after(async () => { restoreFetch && restoreFetch(); discord && discord.restore(); await browser?.close(); server?.close(); });

  async function openWiki(p) {
    await p.goto(base + "/wiki-sammeln/index.html");
    if (!p.ctx.leaves.length) p.ctx.leaves = await p.evaluate(() => ALL_LEAVES.slice(0, 3).map(c => c.p));
    await authState(p);
    await p.evaluate(() => loadLive());
  }

  test("nicht angemeldet: Anmeldekarte, nur öffentlicher Fortschritt ohne Namen, keine Freundesdaten", async () => {
    const p = await page();
    await openWiki(p);
    assert.equal(await authState(p), "signed_out");
    assert.equal(await shown(p, "#ws-auth [data-fa-login]"), 1);
    assert.match(await p.textContent("#ws-auth"), /persönlich eingeladene Freunde/);
    assert.equal(await p.isVisible("#ws-public"), true);
    assert.equal(await shown(p, "#ws-send, .ws-icons-bar, [data-take], [data-release], [data-view]"), 0);
    await p.click("#ws-open");
    assert.equal(await shown(p, ".ws-leaf-who"), 0, "Namen ohne Anmeldung sichtbar");
    assert.equal(await shown(p, "[data-take], [data-view]"), 0);
    const paths = p.ctx.sb.map(r => r.path);
    assert.ok(paths.includes("/rest/v1/wiki_fortschritt"));
    assert.ok(!paths.some(x => FREUNDES_DATEN.test(x)), "Freundesdaten abgefragt: " + paths.join(", "));
    assert.ok(p.ctx.sb.every(r => !r.auth), "Authorization ohne Anmeldung gesendet");
    // Formulare direkt aufgerufen: nichts geht an den Worker
    await p.evaluate(() => { try { openData(ALL_LEAVES[0].p); } catch {} });
    const r = await p.evaluate(() => formsSend("wiki-event", { kind: "release", pack: "X" }, [], wsAuth));
    assert.equal(r.error, "auth_required");
    assert.equal(p.ctx.requests.length, 0);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Anmeldung mit Discord (PKCE): Rücksprung, Adresse bereinigt, Werkzeuge sichtbar", async () => {
    const p = await page();
    await openWiki(p);
    await Promise.all([p.waitForURL(/code=e2e-code-ok/), p.click("#ws-auth [data-fa-login]")]);
    const a = p.ctx.authorize;
    assert.equal(a.searchParams.get("provider"), "discord");
    assert.equal(a.searchParams.get("redirect_to"), base + "/wiki-sammeln/index.html");
    assert.ok(a.searchParams.get("code_challenge"), "kein PKCE");
    assert.equal(a.searchParams.get("code_challenge_method"), "s256");
    assert.equal(await authState(p), "friend");
    assert.ok(p.ctx.pkce && p.ctx.pkce.code_verifier, "Code ohne Verifier eingelöst");
    assert.equal(new URL(p.url()).search, "", "Code bleibt in der Adresse");
    assert.match(await p.textContent("#ws-auth"), /Angemeldet als\s*Anna/);
    assert.equal(await p.isVisible("#ws-send"), true);
    assert.equal(await p.isVisible("#ws-public"), false);
    assert.ok(await p.evaluate(() => !!localStorage.getItem("o2h.auth")));
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("abgelehntes Discord-Konto (Hook): Hinweis, keine Sitzung, keine Freundesdaten", async () => {
    const p = await page({ oauth: "deny" });
    await openWiki(p);
    await Promise.all([p.waitForURL(/error=access_denied/), p.click("#ws-auth [data-fa-login]")]);
    assert.equal(await authState(p), "denied");
    assert.match(await p.textContent("#ws-auth"), /nicht freigeschaltet/);
    assert.equal(new URL(p.url()).search, "");
    assert.equal(await p.evaluate(() => localStorage.getItem("o2h.auth")), null);
    assert.equal(await shown(p, "#ws-send"), 0);
    assert.ok(!p.ctx.sb.some(r => FREUNDES_DATEN.test(r.path)));
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("angemeldet, aber nicht auf der Freundesliste: abgemeldet, kein Zugriff", async () => {
    const p = await page({ friend: FREMD });
    await openWiki(p);
    assert.equal(await authState(p), "no_access");
    assert.match(await p.textContent("#ws-auth"), /nicht \(mehr\) auf der Freundesliste/);
    assert.equal(await p.evaluate(() => localStorage.getItem("o2h.auth")), null, "Sitzung ohne Zugang bleibt gespeichert");
    assert.equal(await shown(p, "#ws-send, [data-take]"), 0);
    assert.ok(!p.ctx.sb.some(r => FREUNDES_DATEN.test(r.path)));
    assert.equal(p.ctx.requests.length, 0);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Freundin: Paket übernehmen und freigeben – RPC ohne Namen, Discord mit Namen aus der Liste", async () => {
    const before = discord.calls.length;
    const p = await page({ friend: ANNA });
    await openWiki(p);
    assert.equal(await authState(p), "friend");
    await p.click("#ws-open");
    assert.match(await p.textContent("#ws-tree"), /Übernommen von Bert/, "Freunde sehen Bearbeiter");
    const pfad = p.ctx.leaves[0];
    await p.click(`[data-take="${pfad}"]`);
    assert.equal(await p.textContent("#ws-take-me"), "Anna");
    await p.check("#ws-take-consent");
    await p.click("#ws-take-go");
    await waitCalls(before + 1);
    await p.click(`[data-release="${pfad}"]`);
    await p.click(`[data-release="${pfad}"]`);
    await waitCalls(before + 2);
    const rpcs = p.ctx.sb.filter(r => /\/rpc\/(claim|release)_paket$/.test(r.path));
    assert.equal(rpcs.length, 2);
    for (const r of rpcs) {
      assert.deepEqual(Object.keys(JSON.parse(r.body)), ["p_pfad"]);
      assert.equal(subOf(r.auth), ANNA);
    }
    const [take, release] = discord.calls.slice(before).map(c => c.payload.embeds[0]);
    assert.match(take.title, /übernommen/i); assert.match(release.title, /freigegeben/i);
    assert.ok([take, release].every(e => e.footer.text === EVENT_VERIFIED));
    assert.ok(JSON.stringify(take).includes("Anna"));
    assert.ok(p.ctx.requests.every(r => subOf(r.auth) === ANNA), "Worker-Anfrage ohne Token");
    assert.ok(p.ctx.requests.every(r => !/eyJ/.test(r.url)), "Token in der Adresse");
    // fremdes Paket (Bert): kein Freigeben-Knopf
    assert.equal(await p.$$eval(`[data-release="${p.ctx.leaves[1]}"]`, e => e.length), 0);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Freundin: 12 Screenshots → 2 Discord-Nachrichten, Turnstile wird nicht gebraucht", async () => {
    const before = discord.calls.length, checks = discord.verifications.length;
    const p = await page({ friend: ANNA });
    await openWiki(p);
    await p.selectOption("#ws-pack", p.ctx.leaves[0]);
    assert.equal(await p.textContent("#ws-me"), "Anna");
    await p.setInputFiles("#ws-files", Array.from({ length: 12 }, (_, i) => png(`wiki-${i + 1}.png`)));
    await p.check("#ws-consent");
    await p.click("#ws-submit");
    await p.waitForSelector("#ws-ok:not([hidden])", { timeout: 15000 });
    const sent = discord.calls.slice(before);
    assert.equal(sent.length, 2);
    assert.ok(sent.every(c => c.url === HOOKS.WEBHOOK_WIKI));
    assert.equal(sent[0].files.length, 10);
    assert.match(sent[1].payload.content, /^↳ Teil 2\/2 – Anna/);
    assert.equal(sent[0].payload.embeds[0].footer.text, VERIFIED);
    assert.equal(discord.verifications.length, checks, "Turnstile für Freunde aufgerufen");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Freundin: Daten ansehen, Kommentar und Antwort – ohne Namensfeld", async () => {
    const before = discord.calls.length;
    const p = await page({ friend: ANNA });
    await openWiki(p);
    await p.evaluate(pf => openData(pf), p.ctx.leaves[0]);
    await p.waitForSelector(".wq-card [data-toggle]");
    assert.equal(await p.textContent("#ws-c-me"), "Anna");
    assert.equal(await p.$$eval("#ws-c-who, #wq-who, #ws-who, #ws-take-who, #wi-who", e => e.length), 0);
    await p.selectOption("#ws-c-art", "korrektur");
    await p.fill("#ws-c-stelle", "Drops");
    await p.fill("#ws-c-text", "Der Drop fehlt @here");
    await p.check("#ws-c-consent");
    await p.click("#ws-c-go");
    await p.waitForSelector("#ws-c-ok:not([hidden])");
    await waitCalls(before + 1);
    await p.check("#wq-consent");
    await p.click(".wq-card [data-toggle]");
    await p.fill(".wq-card textarea", "Er heißt Testboss.");
    await p.click(".wq-card [data-send]");
    await waitCalls(before + 2);
    const rpcs = p.ctx.sb.filter(r => r.path === "/rest/v1/rpc/kommentar_senden").map(r => JSON.parse(r.body));
    assert.equal(rpcs.length, 2);
    assert.ok(rpcs.every(b => !("p_name" in b)));
    assert.ok(p.ctx.sb.filter(r => r.path === "/rest/v1/wiki_kommentare").every(r => !/select=\*/.test(decodeURIComponent(r.search))), "select=* auf Kommentaren");
    const [comment, answer] = discord.calls.slice(before).map(c => c.payload.embeds[0]);
    assert.ok(!JSON.stringify(comment).includes("@here"));
    assert.ok(JSON.stringify(answer).includes("Er heißt Testboss."));
    assert.ok([comment, answer].every(e => e.footer.text === EVENT_VERIFIED));
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Freundin: Icon-Namen senden", async () => {
    const p = await page({ friend: ANNA });
    await openWiki(p);
    await p.evaluate(() => window.wsIconApi.ready);
    await p.evaluate(() => window.wsIconApi.send([{ id: "icon-001", name: "Testname" }, { id: "icon-002", skip: true }]));
    const c = discord.calls.at(-1);
    assert.equal(c.url, HOOKS.WEBHOOK_WIKI);
    assert.match(c.payload.embeds[0].description, /^`icon-001` → \*\*Testname\*\*/);
    assert.equal(c.payload.embeds[0].footer.text, VERIFIED);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Abmelden: Sitzung gelöscht, Freundesdaten und Werkzeuge sofort weg", async () => {
    const p = await page({ friend: ANNA });
    await openWiki(p);
    await p.click("#ws-open");
    assert.ok(await shown(p, ".ws-leaf-who") > 0);
    await p.click("#ws-auth [data-fa-logout]");
    await p.waitForFunction(() => window.FriendsAuth.state().state === "signed_out");   // Abmelden läuft asynchron
    assert.equal(await p.evaluate(() => localStorage.getItem("o2h.auth")), null);
    assert.equal(await shown(p, ".ws-leaf-who, #ws-send, [data-take]"), 0);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  /* --- Befund P1 ChatGPT 2 (HQ #13): verspätete Antworten, Abmelden, paralleles Öffnen --- */
  function holder(p, match) {
    let open; const gate = new Promise(r => { open = r; });
    p.ctx.hold = u => (match(u) ? gate : null);
    return () => { p.ctx.hold = null; open(); };
  }
  const settle = p => p.waitForTimeout(400);

  test("Abmelden während Freundesdaten laden: späte Antwort füllt nichts wieder auf", async () => {
    const p = await page({ friend: ANNA });
    await openWiki(p);
    await p.click("#ws-open");
    const release = holder(p, u => /\/rest\/v1\/(wiki_pakete|wiki_seiten)$/.test(u.pathname));
    await p.evaluate(() => { loadLive(); });
    await p.waitForTimeout(150);
    await p.click("#ws-auth [data-fa-logout]");
    await p.waitForFunction(() => window.FriendsAuth.state().state === "signed_out");
    release(); await settle(p);
    assert.equal(await shown(p, ".ws-leaf-who, [data-view], [data-take]"), 0, "Namen/Aktionen nach dem Abmelden");
    assert.deepEqual(await p.evaluate(() => [PUB.size, ALL_LEAVES.filter(c => c.w || c.wid).length]), [0, 0]);
    assert.ok(!(await p.textContent("#ws-tree")).includes("Bert"));
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Abmelden bei offenem Datendialog: Inhalt und Eingaben weg, späte Antwort zeigt nichts", async () => {
    const p = await page({ friend: ANNA });
    await openWiki(p);
    const release = holder(p, u => u.pathname === "/rest/v1/wiki_kommentare");
    await p.evaluate(pf => { openData(pf); }, p.ctx.leaves[0]);
    await p.fill("#ws-c-text", "Halb geschriebener Kommentar");
    await p.check("#ws-c-consent");
    await p.evaluate(() => window.FriendsAuth.signOut());
    release(); await settle(p);
    assert.equal(await p.evaluate(() => document.getElementById("ws-data-dlg").open), false);
    assert.equal(await p.evaluate(() => document.getElementById("ws-data-body").innerHTML), "");
    assert.equal(await p.inputValue("#ws-c-text"), "");
    assert.equal(await p.isChecked("#ws-c-consent"), false);
    assert.equal(await p.textContent("#ws-c-me"), "");
    const html = await p.content();
    assert.ok(!html.includes("Alter Kommentar") && !html.includes("Wie heißt der Boss?"), "private Daten im Dokument");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("zwei Pakete schnell nacheinander öffnen: die ältere Antwort überschreibt die Ansicht nicht", async () => {
    const p = await page({ friend: ANNA });
    await openWiki(p);
    const [first, second] = p.ctx.leaves;
    const release = holder(p, u => u.pathname === "/rest/v1/wiki_seiten" && u.search.includes(encodeURIComponent(first)));
    await p.evaluate(pf => { openData(pf); }, first);
    await p.waitForTimeout(100);
    await p.evaluate(pf => openData(pf), second);
    await p.waitForSelector("#ws-c-list");
    await p.evaluate(() => { document.getElementById("ws-c-list").dataset.marke = "zweites"; });
    release(); await settle(p);
    assert.equal(await p.evaluate(() => dataPfad), second);
    assert.equal(await p.evaluate(() => document.getElementById("ws-c-list")?.dataset.marke), "zweites", "Ansicht durch alte Antwort ersetzt");
    assert.equal(await p.textContent("#ws-data-title"), await p.evaluate(pf => pathLabels(BY_P.get(pf)).join(" › "), second));
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("zwei Tabs: Abmelden im zweiten Tab – erster Tab sendet nichts mehr unter dem alten Konto", async () => {
    const p = await page({ friend: ANNA });
    await openWiki(p);
    assert.equal(await authState(p), "friend");
    const p2 = await p.ctx.newPage();
    await p2.goto(base + "/wiki-sammeln/index.html");
    assert.equal(await p2.evaluate(() => window.FriendsAuth.ready.then(() => window.FriendsAuth.state().state)), "friend");
    await p2.click("#ws-auth [data-fa-logout]");
    await p2.waitForFunction(() => window.FriendsAuth.state().state === "signed_out");
    const before = p.ctx.requests.length;
    const tokenNow = await p.evaluate(() => window.FriendsAuth.freshToken());
    assert.equal(tokenNow, "", "Tab 1 liefert weiter ein Token");
    const r = await p.evaluate(() => formsSend("wiki-event", { kind: "release", pack: "X" }, [], wsAuth));
    assert.equal(r.error, "auth_required");
    assert.equal(p.ctx.requests.length, before, "Anfrage an den Worker");
    await p.waitForFunction(() => window.FriendsAuth.state().state !== "friend");
    assert.equal(await shown(p, ".ws-leaf-who, #ws-send, [data-take]"), 0);
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Übersetzer: Entwürfe gehören dem Konto – fremde Entwürfe werden nicht übernommen", async () => {
    const p = await page({ friend: ANNA });
    await p.ctx.addInitScript(([fremd]) => {
      if (sessionStorage.getItem("tr-seeded")) return;
      localStorage.setItem("o2h.translate:" + fremd, JSON.stringify({ langs: ["de", "en"], entries: { x: { en: "Fremder Entwurf" } } }));
      localStorage.setItem("o2h.translate", JSON.stringify({ langs: ["de", "en"], entries: { y: { en: "Alter Entwurf" } } }));
      sessionStorage.setItem("tr-seeded", "1");
    }, [FREMD]);
    await p.goto(base + "/uebersetzen/index.html");
    assert.equal(await authState(p), "friend");
    const st = await p.evaluate(() => state.entries);
    assert.ok(!JSON.stringify(st).includes("Fremder Entwurf"), "Entwurf eines anderen Kontos übernommen");
    assert.equal(st.y && st.y.en, "Alter Entwurf", "Altbestand ohne Konto nicht übernommen");
    assert.equal(await p.evaluate(() => localStorage.getItem("o2h.translate")), null, "Altbestand bleibt kontolos liegen");
    await p.evaluate(() => { setEntry(ITEMS[0].id, { en: "Annas Entwurf" }); });
    assert.match(await p.evaluate(a => localStorage.getItem("o2h.translate:" + a), ANNA), /Annas Entwurf/);
    assert.match(await p.evaluate(f => localStorage.getItem("o2h.translate:" + f), FREMD), /Fremder Entwurf/, "fremder Entwurf überschrieben");
    await p.evaluate(() => window.FriendsAuth.signOut());
    await p.waitForFunction(() => window.FriendsAuth.state().state === "signed_out");
    assert.deepEqual(await p.evaluate(() => state.entries), {}, "Entwürfe nach dem Abmelden noch geladen");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("Übersetzer: ohne Anmeldung ganz verborgen; als Freundin senden (Name aus der Liste)", async () => {
    const p1 = await page();
    await p1.goto(base + "/uebersetzen/index.html");
    assert.equal(await authState(p1), "signed_out");
    assert.equal(await shown(p1, ".tr-bar, #tr-list, .tr-steps"), 0);
    assert.equal(await shown(p1, "#tr-auth [data-fa-login]"), 1);
    assert.equal(p1.ctx.requests.length, 0);
    await p1.ctx.close();

    const before = discord.calls.length;
    const p = await page({ friend: ANNA });
    await p.goto(base + "/uebersetzen/index.html");
    assert.equal(await authState(p), "friend");
    assert.equal(await p.isVisible(".tr-bar"), true);
    assert.equal(await p.textContent("#tr-me"), "Anna");
    await p.evaluate(() => { state.entries[ITEMS[0].id] = { en: "Test Name" }; });
    await p.click("#tr-send");
    await waitCalls(before + 1);
    const c = discord.calls.at(-1);
    assert.equal(c.url, HOOKS.WEBHOOK_TRANSLATION);
    const file = JSON.parse(c.files[0].text);
    assert.equal(file.von, "Anna");
    assert.equal(file.items[0].en.neu, "Test Name");
    assert.ok(c.payload.embeds[0].footer.text.startsWith(VERIFIED));
    assert.ok(!(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("o2h.translate")).map(k => localStorage.getItem(k)).join(""))).includes("Anna"), "Name im Übersetzer-Speicher");
    assert.deepEqual(p.errors, []);
    await p.ctx.close();
  });

  test("echte Einstellungen (Anmeldung aus): keine Verbindung zu Supabase, Übersetzer verborgen", async () => {
    for (const path of ["/wiki-sammeln/index.html", "/uebersetzen/index.html"]) {
      const p = await page({ settings: false, friend: ANNA });
      await p.goto(base + path);
      assert.equal(await authState(p), "closed");
      await p.waitForTimeout(500);
      assert.deepEqual(p.ctx.sb, [], "Supabase kontaktiert auf " + path);
      assert.equal(p.ctx.requests.length, 0);
      assert.equal(await shown(p, ".fa-only"), 0, "Freundes-Werkzeug sichtbar auf " + path);
      assert.deepEqual(p.errors, []);
      await p.ctx.close();
    }
  });
});

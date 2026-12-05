/* LEG-01 Phase 2: Anmeldung der Freunde im ECHTEN Worker
   Eigene Testschlüssel (ES256, RS256), simuliertes JWKS, simulierte RPC
   freund_profil und simulierter Auth-Server. Nichts geht ins Internet. */
import test, { describe, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../worker/forms-worker.js";
import { ENV, ORIGIN, TURNSTILE_OK, mockDiscord, makeRequest, image, body, freshIp, HOOKS } from "./helpers.mjs";

const KEY = "sb_publishable_testschluessel";
const enc = new TextEncoder();
const b64u = b => Buffer.from(b).toString("base64url");
const uuid = () => crypto.randomUUID();

let ES, RS, ES_OTHER;
before(async () => {
  ES = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  ES_OTHER = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  RS = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
});
const pub = async (k, kid, alg) => ({ ...(await crypto.subtle.exportKey("jwk", k.publicKey)), kid, alg, use: "sig" });

let projectNo = 0;
function project() { const ref = "proj" + (++projectNo) + "abc"; return { ref, base: `https://${ref}.supabase.co` }; }

async function sign({ base, alg = "ES256", kid = "es1", key, claims = {}, header = {} }) {
  const now = Math.floor(Date.now() / 1000);
  const h = { alg, typ: "JWT", kid, ...header };
  const p = { iss: base + "/auth/v1", aud: "authenticated", role: "authenticated", sub: claims.sub || uuid(), iat: now, exp: now + 600, is_anonymous: false, ...claims };
  const data = b64u(enc.encode(JSON.stringify(h))) + "." + b64u(enc.encode(JSON.stringify(p)));
  if (alg === "none") return data + ".";
  const k = key || (alg === "RS256" ? RS : ES).privateKey;
  const algo = alg === "RS256" ? { name: "RSASSA-PKCS1-v1_5" } : { name: "ECDSA", hash: "SHA-256" };
  const sig = alg === "HS256" ? new Uint8Array(32) : new Uint8Array(await crypto.subtle.sign(algo, k, enc.encode(data)));
  return data + "." + b64u(sig);
}

/* Simulierter Supabase-Dienst + Discord */
function mockSupabase(base, { jwks, friends = {}, rpc, authUser } = {}) {
  const discord = mockDiscord();
  const inner = globalThis.fetch;
  const log = { jwks: 0, rpc: 0, user: 0, tokens: [] };
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u === base + "/auth/v1/.well-known/jwks.json") { log.jwks++; return new Response(JSON.stringify({ keys: await jwks() })); }
    if (u === base + "/rest/v1/rpc/freund_profil") {
      log.rpc++;
      assert.equal(init.headers.apikey, KEY);
      const t = String(init.headers.Authorization).replace(/^Bearer /, ""); log.tokens.push(t);
      if (rpc) return rpc(t);
      const sub = JSON.parse(Buffer.from(t.split(".")[1], "base64url")).sub;
      return new Response(JSON.stringify(friends[sub] || null), { status: 200 });
    }
    if (u === base + "/auth/v1/user") { log.user++; return authUser(init.headers.Authorization); }
    if (u.includes(".supabase.co")) throw new Error("unerwartete Supabase-Adresse " + u);
    return inner(url, init);
  };
  return { discord, log, restore: () => { discord.restore(); } };
}

const envFor = base => ({ ...ENV, SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: KEY, TURNSTILE_SECRET: "test-secret" });
const EVENT = { kind: "comment", pack: "Bosse › Normal", pfad: "bosses/normal", art: "kommentar", stelle: "", text: "Bitte prüfen" };
function req(form, fields, token, { ip = freshIp(), files = [] } = {}) {
  const r = makeRequest(form, fields, files, { ip });
  const h = new Headers(r.headers); if (token !== undefined) h.set("Authorization", token);
  return new Request(r, { headers: h });
}
let mock;
afterEach(() => { mock?.restore(); mock = null; });

describe("Freunde-Anmeldung im Worker", () => {
  test("gültiges ES256-Token eines Freundes: Name aus der Liste, kein Turnstile", async () => {
    const { base } = project(); const sub = uuid();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")], friends: { [sub]: { anzeigename: "Anna", rolle: "freund" } } });
    const res = await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base, claims: { sub } })), envFor(base));
    assert.equal(res.status, 200, JSON.stringify(await body(res.clone())));
    const call = mock.discord.calls.at(-1);
    assert.equal(call.url, HOOKS.WEBHOOK_WIKI);
    const von = call.payload.embeds[0].fields.find(f => f.name === "Von");
    assert.equal(von.value, "Anna");
    // Name geprüft, Ereignis selbst nicht: beide Hinweise (Befund P2 ChatGPT 2, HQ #13)
    assert.equal(call.payload.embeds[0].footer.text, "Name aus der Freundesliste (angemeldet) · Ereignis von der Seite gemeldet – nicht mit der Datenbank abgeglichen");
    assert.equal(mock.discord.verifications.length, 0, "kein Turnstile für Freunde");
    assert.ok(!JSON.stringify(call.payload).includes(mock.log.tokens[0].slice(0, 20)), "Token an Discord");
  });

  test("gültiges RS256-Token: Upload geht durch", async () => {
    const { base } = project(); const sub = uuid();
    mock = mockSupabase(base, { jwks: async () => [await pub(RS, "rs1", "RS256")], friends: { [sub]: { anzeigename: "Ben", rolle: "freund" } } });
    const { who, ...fields } = { who: "x", pack: "Bosse › Normal", note: "", names: "", lang: "de", consent: "1", part: 1, parts: 1, total: 1, offset: 0 };
    const res = await worker.fetch(req("wiki-upload", fields, "Bearer " + await sign({ base, alg: "RS256", kid: "rs1", claims: { sub } }), { files: [image()] }), envFor(base));
    assert.equal(res.status, 200);
    assert.equal(mock.discord.calls.at(-1).payload.embeds[0].fields.find(f => f.name === "Von").value, "Ben");
  });

  test("ohne Token: 401 auth_required, nichts gelesen, nichts gesendet", async () => {
    const { base } = project();
    mock = mockSupabase(base, { jwks: async () => [] });
    for (const h of [undefined, "", "Basic abc", "Bearer", "Bearer a b"]) {
      const res = await worker.fetch(req("wiki-event", EVENT, h), envFor(base));
      assert.equal(res.status, 401, String(h)); assert.deepEqual(await body(res), { error: "auth_required" });
    }
    assert.equal(mock.discord.calls.length, 0); assert.equal(mock.log.rpc, 0);
  });

  test("ungültige Tokens: 401 auth_invalid, Freundesliste wird nicht gefragt", async () => {
    const { base } = project(); const sub = uuid();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256"), await pub(RS, "rs1", "RS256")], friends: { [sub]: { anzeigename: "Anna" } } });
    const now = Math.floor(Date.now() / 1000);
    const bad = [
      ["alg none", await sign({ base, alg: "none", claims: { sub } })],
      ["HS256 ohne Freigabe", await sign({ base, alg: "HS256", claims: { sub } })],
      ["falscher Schlüssel", await sign({ base, key: ES_OTHER.privateKey, claims: { sub } })],
      ["unbekannte kid", await sign({ base, kid: "gibtsnicht", claims: { sub } })],
      ["alg/kid vertauscht", await sign({ base, alg: "RS256", kid: "es1", claims: { sub } })],
      ["ohne kid", await sign({ base, header: { kid: undefined }, claims: { sub } })],
      ["falscher iss", await sign({ base, claims: { sub, iss: "https://evil.supabase.co/auth/v1" } })],
      ["falsche aud", await sign({ base, claims: { sub, aud: "anon" } })],
      ["Rolle anon", await sign({ base, claims: { sub, role: "anon" } })],
      ["Rolle service_role", await sign({ base, claims: { sub, role: "service_role" } })],
      ["abgelaufen", await sign({ base, claims: { sub, exp: now - 1 } })],
      ["iat in der Zukunft", await sign({ base, claims: { sub, iat: now + 3600 } })],
      ["nbf in der Zukunft", await sign({ base, claims: { sub, nbf: now + 3600 } })],
      ["sub keine UUID", await sign({ base, claims: { sub: "admin" } })],
      ["anonyme Sitzung", await sign({ base, claims: { sub, is_anonymous: true } })],
      ["Unsinn", "a.b.c"],
      ["zu lang", "a".repeat(5000) + ".b.c"]
    ];
    for (const [name, t] of bad) {
      const res = await worker.fetch(req("wiki-event", EVENT, "Bearer " + t), envFor(base));
      assert.equal(res.status, 401, name); assert.deepEqual(await body(res), { error: "auth_invalid" }, name);
    }
    assert.equal(mock.log.rpc, 0, "Freundesliste darf bei ungültigem Token nicht gefragt werden");
    assert.equal(mock.discord.calls.length, 0);
  });

  test("gültig, aber nicht auf der Freundesliste: 403 no_access", async () => {
    const { base } = project();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")] });
    const res = await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base })), envFor(base));
    assert.equal(res.status, 403); assert.deepEqual(await body(res), { error: "no_access" });
    assert.equal(mock.discord.calls.length, 0);
  });

  test("Freundesliste nicht erreichbar oder Fehler: fail closed", async () => {
    for (const [what, rpc, status, error] of [
      ["500", () => new Response("x", { status: 500 }), 503, "auth_unavailable"],
      ["Netzwerk", () => { throw new Error("down"); }, 503, "auth_unavailable"],
      ["kaputtes JSON", () => new Response("{", { status: 200 }), 503, "auth_unavailable"],
      ["401", () => new Response("{}", { status: 401 }), 401, "auth_invalid"],
      ["leerer Name", () => new Response(JSON.stringify({ anzeigename: "" }), { status: 200 }), 503, "auth_unavailable"]
    ]) {
      const { base } = project();
      mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")], rpc });
      const res = await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base })), envFor(base));
      assert.equal(res.status, status, what); assert.deepEqual(await body(res), { error }, what);
      assert.equal(mock.discord.calls.length, 0);
      mock.restore(); mock = null;
    }
  });

  test("JWKS nicht erreichbar: 503, kein Durchlass", async () => {
    const { base } = project();
    mock = mockSupabase(base, { jwks: async () => { throw new Error("down"); } });
    const res = await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base })), envFor(base));
    assert.equal(res.status, 503);
  });

  test("JWKS wird zwischengespeichert; neuer Schlüssel (Rotation) wird einmal nachgeladen", async () => {
    const { base } = project(); const sub = uuid();
    let keys = [await pub(ES, "es1", "ES256")];
    mock = mockSupabase(base, { jwks: async () => keys, friends: { [sub]: { anzeigename: "Anna" } } });
    for (let i = 0; i < 3; i++) assert.equal((await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base, claims: { sub } })), envFor(base))).status, 200);
    assert.equal(mock.log.jwks, 1);
    keys = [...keys, await pub(RS, "rs2", "RS256")];
    assert.equal((await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base, alg: "RS256", kid: "rs2", claims: { sub } })), envFor(base))).status, 200);
    assert.equal(mock.log.jwks, 2);
    // unbekannte kid direkt danach: kein Dauer-Nachladen (höchstens alle 30 s)
    await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base, kid: "nochmal-neu", claims: { sub } })), envFor(base));
    assert.equal(mock.log.jwks, 2);
  });

  test("HS256 nur mit SUPABASE_LEGACY_HS256 und Prüfung durch den Auth-Server", async () => {
    const { base } = project(); const sub = uuid();
    let answer = () => new Response(JSON.stringify({ id: sub }), { status: 200 });
    mock = mockSupabase(base, { jwks: async () => [], friends: { [sub]: { anzeigename: "Alt" } }, authUser: () => answer() });
    const env = { ...envFor(base), SUPABASE_LEGACY_HS256: "1" };
    const t = "Bearer " + await sign({ base, alg: "HS256", claims: { sub } });
    assert.equal((await worker.fetch(req("wiki-event", EVENT, t), env)).status, 200);
    answer = () => new Response(JSON.stringify({ id: uuid() }), { status: 200 });
    assert.equal((await worker.fetch(req("wiki-event", EVENT, t), env)).status, 401, "anderer Nutzer");
    answer = () => new Response("{}", { status: 401 });
    assert.equal((await worker.fetch(req("wiki-event", EVENT, t), env)).status, 401);
    answer = () => new Response("{}", { status: 500 });
    assert.equal((await worker.fetch(req("wiki-event", EVENT, t), env)).status, 503);
    // abgelaufen: gar nicht erst beim Auth-Server nachfragen
    const before = mock.log.user;
    await worker.fetch(req("wiki-event", EVENT, "Bearer " + await sign({ base, alg: "HS256", claims: { sub, exp: 1 } })), env);
    assert.equal(mock.log.user, before);
  });

  test("mitgeschicktes who wird abgelehnt", async () => {
    const { base } = project(); const sub = uuid();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")], friends: { [sub]: { anzeigename: "Anna" } } });
    const res = await worker.fetch(req("wiki-event", { ...EVENT, who: "Fremder" }, "Bearer " + await sign({ base, claims: { sub } })), envFor(base));
    assert.equal(res.status, 400); assert.deepEqual(await body(res), { error: "unexpected_field" });
    assert.equal(mock.discord.calls.length, 0);
  });

  test("Rate-Limit je Konto, auch über verschiedene IPs", async () => {
    const { base } = project(); const sub = uuid();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")], friends: { [sub]: { anzeigename: "Anna" } } });
    const t = "Bearer " + await sign({ base, claims: { sub } });
    const codes = [];
    for (let i = 0; i < 22; i++) codes.push((await worker.fetch(req("wiki-event", EVENT, t, { ip: "198.51.100." + i }), envFor(base))).status);
    assert.equal(codes.filter(c => c === 200).length, 20);
    assert.equal(codes.at(-1), 429);
  });

  test("nicht eingerichtet: Freunde-Formulare bleiben geschlossen", async () => {
    const { base } = project();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")] });
    const t = "Bearer " + await sign({ base });
    for (const env of [{ ...ENV }, { ...envFor(base), SUPABASE_URL: "https://evil.example" }, { ...envFor(base), SUPABASE_URL: "http://" + base.slice(8) },
                       { ...envFor(base), SUPABASE_PUBLISHABLE_KEY: "" }, { ...envFor(base), SUPABASE_PUBLISHABLE_KEY: "sb_secret_abc" }]) {
      const res = await worker.fetch(req("wiki-event", EVENT, t), env);
      assert.equal(res.status, 503); assert.deepEqual(await body(res), { error: "not_open" });
    }
    assert.equal(mock.log.jwks + mock.log.rpc, 0);
  });

  /* --- Befunde P2 ChatGPT 2 (HQ #13, 2026-12-05) --- */
  test("FRIENDS_OPEN fehlt/≠ \"1\": 503 not_open vor jeder Prüfung – kein JWKS, keine RPC, nichts gelesen", async () => {
    const { base } = project(); const sub = uuid();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")], friends: { [sub]: { anzeigename: "Anna" } } });
    const t = "Bearer " + await sign({ base, claims: { sub } });
    const { FRIENDS_OPEN, ...closed } = envFor(base);
    for (const env of [closed, { ...closed, FRIENDS_OPEN: "0" }, { ...closed, FRIENDS_OPEN: "true" }, { ...closed, FRIENDS_OPEN: "" }]) {
      for (const form of ["wiki-upload", "wiki-event", "wiki-icons", "translation"]) {
        const res = await worker.fetch(req(form, EVENT, t), env);
        assert.equal(res.status, 503, form); assert.deepEqual(await body(res), { error: "not_open" });
      }
    }
    assert.equal(mock.log.jwks + mock.log.rpc, 0);
    assert.equal(mock.discord.calls.length, 0);
  });

  test("frühe Anmelde-Bremse je IP: ungültige Tokens erreichen JWKS/RPC nur begrenzt", async () => {
    const { base } = project();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")] });
    const ip = "203.0.113.77", codes = [];
    const bad = "Bearer " + await sign({ base, key: ES_OTHER.privateKey });   // falsche Signatur
    for (let i = 0; i < 65; i++) codes.push((await worker.fetch(req("wiki-event", EVENT, bad, { ip }), envFor(base))).status);
    assert.equal(codes.filter(c => c === 401).length, 60);
    assert.deepEqual(codes.slice(60), [429, 429, 429, 429, 429]);
    // andere IP ist nicht betroffen
    assert.equal((await worker.fetch(req("wiki-event", EVENT, bad, { ip: "203.0.113.78" }), envFor(base))).status, 401);
  });

  test("gleichzeitige Anfragen mit unbekanntem Schlüssel teilen sich einen JWKS-Abruf", async () => {
    const { base } = project(); const sub = uuid();
    let release; const gate = new Promise(r => { release = r; });
    mock = mockSupabase(base, { jwks: async () => { await gate; return [await pub(ES, "es1", "ES256")]; }, friends: { [sub]: { anzeigename: "Anna" } } });
    const t = "Bearer " + await sign({ base, claims: { sub } });
    const all = Promise.all(Array.from({ length: 8 }, () => worker.fetch(req("wiki-event", EVENT, t), envFor(base))));
    await new Promise(r => setTimeout(r, 50));
    release();
    const codes = (await all).map(r => r.status);
    assert.deepEqual(codes, Array(8).fill(200));
    assert.equal(mock.log.jwks, 1, "JWKS mehrfach gleichzeitig abgerufen");
  });

  test("CORS erlaubt den Authorization-Header", async () => {
    const res = await worker.fetch(new Request("https://forms.example.workers.dev/submit/wiki-event", { method: "OPTIONS", headers: { Origin: ORIGIN } }), ENV);
    assert.match(res.headers.get("Access-Control-Allow-Headers"), /Authorization/);
  });

  test("Bewerbungen bleiben auch mit Anmeldung aus; Feedback braucht weiter Turnstile", async () => {
    const { base } = project(); const sub = uuid();
    mock = mockSupabase(base, { jwks: async () => [await pub(ES, "es1", "ES256")], friends: { [sub]: { anzeigename: "Anna" } } });
    const t = "Bearer " + await sign({ base, claims: { sub } });
    assert.equal((await worker.fetch(req("helper", {}, t), envFor(base))).status, 404);
    const fb = await worker.fetch(req("feedback", { type: "bug", area: "upp-rechner", text: "Der Rechner zeigt falsche Werte an.", page: "x", device: "y", lang: "de" }, t), { ...envFor(base), FEEDBACK_OPEN: "1" });
    assert.equal(fb.status, 403, "ohne Turnstile-Token abgelehnt");
  });

  test("Quelltext: keine Protokollierung, kein JWT-Secret", () => {
    const src = readFileSync(new URL("../worker/forms-worker.js", import.meta.url), "utf8");
    assert.doesNotMatch(src, /console\./);
    assert.doesNotMatch(src, /JWT_SECRET|service_role|sb_secret_/);
  });
});

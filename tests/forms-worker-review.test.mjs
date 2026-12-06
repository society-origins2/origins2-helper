/* Tests zu den Korrekturen aus dem ersten Code-Review (DEV-02):
   Größengrenze beim Einlesen, Feld-Allowlist, Turnstile.
   Eigene Datei = eigener Prozess, damit die globale Bremse je Instanz frisch startet. */
import test, { describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker-open.mjs";   // Kopie mit allen Formularen offen (nur Baustein-Tests)
import { ENV, ORIGIN, VALID, TURNSTILE_OK, mockDiscord, makeRequest, image, body, freshIp } from "./helpers.mjs";

let discord;
afterEach(() => discord && discord.restore());
const run = (req, env = ENV) => worker.fetch(req, env);

describe("Größengrenze beim Einlesen (Review-Punkt 1)", () => {
  const streamOf = (bytes, chunk = 64 * 1024) => new ReadableStream({
    start(c) { for (let i = 0; i < bytes; i += chunk) c.enqueue(new Uint8Array(Math.min(chunk, bytes - i))); c.close(); }
  });
  const streamed = (bytes, headers = {}) => new Request("https://x.workers.dev/submit/feedback", {
    method: "POST", duplex: "half", body: streamOf(bytes),
    headers: { Origin: ORIGIN, "CF-Connecting-IP": freshIp(), "Content-Type": "multipart/form-data; boundary=xyz", ...headers }
  });
  test("Körper über 11 MB ohne Content-Length → 413", async () => {
    discord = mockDiscord();
    const res = await run(streamed(12 * 1024 * 1024));
    assert.equal(res.status, 413);
    assert.equal((await body(res)).error, "too_large");
    assert.equal(discord.calls.length, 0);
  });
  test("falsches (zu kleines) Content-Length schützt nicht → trotzdem 413", async () => {
    const res = await run(streamed(12 * 1024 * 1024, { "Content-Length": "100" }));
    assert.equal(res.status, 413);
  });
  test("zu großes Content-Length → 413 ohne Einlesen", async () => {
    const res = await run(streamed(10, { "Content-Length": String(50 * 1024 * 1024) }));
    assert.equal(res.status, 413);
  });
  test("echte Formular-Anfrage über 11 MB → 413", async () => {
    const big = () => image("png", "b.png", 4 * 1024 * 1024);
    const res = await run(makeRequest("wiki-upload", { ...VALID.wikiUpload, total: 3 }, [big(), big(), big()]));
    assert.equal(res.status, 413);
  });
});

describe("Nur erwartete Felder und Dateien (Review-Punkt 4)", () => {
  test("unbekanntes Feld → 400 unexpected_field", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", { ...VALID.feedback, payload_json: "{}" }));
    assert.equal((await body(res)).error, "unexpected_field");
    assert.equal(discord.calls.length, 0);
  });
  test("Feld doppelt (wo nicht erlaubt) → 400", async () => {
    const res = await run(makeRequest("feedback", { ...VALID.feedback, text: [VALID.feedback.text, "zweiter Text hier"] }));
    assert.equal((await body(res)).error, "unexpected_field");
  });
  test("Datei unter falschem Namen → 400", async () => {
    const fd = new FormData();
    Object.entries({ ...VALID.feedback, _elapsed: "60000" }).forEach(([k, v]) => fd.append(k, v));
    fd.append("text2", image(), "x.png");
    const res = await run(new Request("https://x.workers.dev/submit/feedback", { method: "POST", body: fd, headers: { Origin: ORIGIN, "CF-Connecting-IP": freshIp() } }));
    assert.equal((await body(res)).error, "unexpected_field");
  });
  test("Text statt Datei unter „files“ → 400", async () => {
    const res = await run(makeRequest("feedback", { ...VALID.feedback, files: "kein bild" }));
    assert.equal((await body(res)).error, "unexpected_field");
  });
  test("zu viele Multipart-Teile → 400 too_many_fields", async () => {
    const res = await run(makeRequest("helper", { ...VALID.helper, tasks: Array(100).fill("data") }, [image()]));
    assert.equal((await body(res)).error, "too_many_fields");
  });
  test("riesiges Textfeld wird vor der Verarbeitung abgewiesen", async () => {
    const res = await run(makeRequest("feedback", { ...VALID.feedback, device: "x".repeat(6000) }));
    assert.equal((await body(res)).error, "invalid_device");
  });
  test("Mehrfachfelder bleiben erlaubt, wo vorgesehen (Helfer: Aufgaben, Sprachen)", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("helper", VALID.helper, [image()]));
    assert.equal(res.status, 200);
  });
});

describe("Turnstile-Bot-Schutz (Review-Punkt 2)", () => {
  const TS_ENV = { ...ENV, TURNSTILE_SECRET: "test-secret" };
  test("ohne TURNSTILE_SECRET: kein Token nötig (bisheriges Verhalten)", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", VALID.feedback));
    assert.equal(res.status, 200);
    assert.equal(discord.verifications.length, 0);
  });
  test("mit Secret, aber ohne Token → 403 captcha, nichts gesendet", async () => {
    discord = mockDiscord();
    for (const form of ["feedback", "wiki-event", "wiki-icons"]) {
      const fields = form === "feedback" ? VALID.feedback : form === "wiki-event" ? { kind: "release", who: "A", pack: "P" } : { who: "Akrios", rows: JSON.stringify([{ id: "icon-001", name: "x" }]) };
      const res = await run(makeRequest(form, fields), TS_ENV);
      assert.equal(res.status, 403, form);
      assert.equal((await body(res)).error, "captcha");
    }
    assert.equal(discord.calls.length, 0);
  });
  test("ungültiges Token → 403", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", { ...VALID.feedback, _token: "gefaelscht" }), TS_ENV);
    assert.equal(res.status, 403);
    assert.equal(discord.verifications.length, 1);
    assert.equal(discord.calls.length, 0);
  });
  test("gültiges Token → gesendet; Secret, Token und IP gehen an Cloudflare", async () => {
    discord = mockDiscord();
    const ip = freshIp();
    const res = await run(makeRequest("wiki-upload", { ...VALID.wikiUpload, _token: TURNSTILE_OK }, [image()], { ip }), TS_ENV);
    assert.equal(res.status, 200);
    assert.deepEqual(discord.verifications[0], { secret: "test-secret", response: TURNSTILE_OK, remoteip: ip });
    assert.equal(discord.calls.length, 1);
  });
  test("Cloudflare nicht erreichbar → im Zweifel ablehnen", async () => {
    discord = mockDiscord(undefined, { turnstile: "down" });
    const res = await run(makeRequest("feedback", { ...VALID.feedback, _token: TURNSTILE_OK }), TS_ENV);
    assert.equal(res.status, 403);
    assert.equal(discord.calls.length, 0);
  });
  test("Honeypot und Mindestzeit greifen vor der Turnstile-Prüfung (spart Anfragen)", async () => {
    discord = mockDiscord();
    await run(makeRequest("feedback", { ...VALID.feedback, website: "x" }), TS_ENV);
    await run(makeRequest("feedback", VALID.feedback, [], { elapsed: 10 }), TS_ENV);
    assert.equal(discord.verifications.length, 0);
  });

  describe("siteverify-Ergebnis muss zu unserer Seite passen (2. Review)", () => {
    const ok = extra => () => ({ success: true, hostname: "society-origins2.github.io", action: "forms", ...extra });
    const send = () => run(makeRequest("feedback", { ...VALID.feedback, _token: TURNSTILE_OK }), TS_ENV);
    for (const [name, result] of [
      ["fremder hostname", ok({ hostname: "evil.example" })],
      ["hostname fehlt", ok({ hostname: undefined })],
      ["falsche action", ok({ action: "login" })],
      ["action fehlt", ok({ action: undefined })],
      ["success fehlt", () => ({ hostname: "society-origins2.github.io", action: "forms" })]
    ]) {
      test(name + " → 403, nichts gesendet", async () => {
        discord = mockDiscord(undefined, { turnstile: result });
        const res = await send();
        assert.equal(res.status, 403);
        assert.equal((await body(res)).error, "captcha");
        assert.equal(discord.calls.length, 0);
      });
    }
    test("hostname wird ohne Groß-/Kleinschreibung verglichen; passt → 200", async () => {
      discord = mockDiscord(undefined, { turnstile: ok({ hostname: "Society-Origins2.GitHub.io" }) });
      assert.equal((await send()).status, 200);
    });
    test("weiterer erlaubter Origin (z. B. lokal) liefert weiteren gültigen hostname", async () => {
      discord = mockDiscord(undefined, { turnstile: ok({ hostname: "localhost" }) });
      const env = { ...TS_ENV, ALLOWED_ORIGINS: ORIGIN + ",http://localhost:8080" };
      assert.equal((await run(makeRequest("feedback", { ...VALID.feedback, _token: TURNSTILE_OK }), env)).status, 200);
      discord.restore();
      discord = mockDiscord(undefined, { turnstile: ok({ hostname: "localhost" }) });
      assert.equal((await send()).status, 403);              // ohne diesen Origin nicht erlaubt
    });
  });
});

describe("IP-Adressen im Rate-Limit (Review PR #2)", () => {
  const T = () => globalThis[Symbol.for("origins2.forms.test")];
  test("Zähler enthält keine IP-Adressen, nur gesalzene Kurzwerte", async () => {
    discord = mockDiscord();
    const ip = "198.51.100.77";
    await run(makeRequest("feedback", VALID.feedback, [], { ip }));
    const keys = [...T().hits().keys()];
    assert.ok(keys.length > 0);
    assert.ok(keys.every(k => !k.includes(ip) && !k.includes("198.51")), "IP im Schlüssel");
    assert.ok(keys.some(k => /^ip:feedback:[0-9a-f]{24}$/.test(k)));
    assert.ok(!JSON.stringify([...T().hits().values()]).includes(ip));
  });
  test("gleiche IP → gleicher Kurzwert (Bremse wirkt weiter)", async () => {
    discord = mockDiscord();
    const ip = freshIp();
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await run(makeRequest("feedback", VALID.feedback, [], { ip }))).status);
    assert.deepEqual(codes, [200, 200, 200, 429]);
  });
  test("abgelaufene Einträge werden weggeräumt", async () => {
    discord = mockDiscord();
    await run(makeRequest("wiki-event", { kind: "release", who: "A", pack: "P" }));
    assert.ok(T().hits().size > 0);
    T().sweep(Date.now() + 11 * 60 * 1000);          // nach Ablauf aller Zählzeiten (max. 10 min)
    assert.equal(T().hits().size, 0);
  });
  test("noch laufende Einträge bleiben erhalten", async () => {
    discord = mockDiscord();
    await run(makeRequest("wiki-event", { kind: "release", who: "A", pack: "P" }));
    const n = T().hits().size;
    T().sweep(Date.now() + 2 * 60 * 1000);           // nach 2 min: 10-min-Fenster läuft noch
    assert.ok(T().hits().size > 0 && T().hits().size <= n);
  });
});

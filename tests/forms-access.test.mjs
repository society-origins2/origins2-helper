/* LEG-01 Phase 1: Zugangsregeln des ECHTEN Workers (nicht der offenen Testkopie)
   - promoter/helper abgeschaltet: 404 disabled, ohne Körper zu lesen, ohne Turnstile, ohne Discord
   - Freunde-Formulare (wiki-*, translation): 503 not_open bis Phase 2
   - feedback: nur mit FEEDBACK_OPEN = "1" (fail closed) */
import test, { describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/forms-worker.js";
import { ENV, ORIGIN, VALID, TURNSTILE_OK, mockDiscord, makeRequest, image, body, freshIp } from "./helpers.mjs";

const run = (req, env = ENV) => worker.fetch(req, env);
let mock;
afterEach(() => { mock?.restore(); mock = null; });

/* Anfrage, deren Körper beim Lesen auffällt */
function trapRequest(form, method = "POST") {
  const state = { read: false };
  const stream = new ReadableStream({ pull(c) { state.read = true; c.enqueue(new TextEncoder().encode("x")); c.close(); } }, { highWaterMark: 0 });
  const init = { method, headers: { Origin: ORIGIN, "CF-Connecting-IP": freshIp(), "Content-Type": "multipart/form-data; boundary=x" } };
  if (method === "POST") { init.body = stream; init.duplex = "half"; }
  return { req: new Request("https://forms.example.workers.dev/submit/" + form, init), state };
}

const FULL_ENV = { ...ENV, TURNSTILE_SECRET: "test-secret" };
const FRIEND_FORMS = ["wiki-upload", "wiki-event", "wiki-icons", "translation"];

describe("Bewerbungen abgeschaltet", () => {
  for (const form of ["promoter", "helper"]) {
    test(`${form}: 404 disabled, Körper ungelesen, kein Turnstile, kein Discord`, async () => {
      mock = mockDiscord();
      const { req, state } = trapRequest(form);
      const res = await run(req, FULL_ENV);
      assert.equal(res.status, 404);
      assert.deepEqual(await body(res), { error: "disabled" });
      assert.equal(state.read, false, "Körper darf nicht gelesen werden");
      assert.equal(mock.calls.length, 0);
      assert.equal(mock.verifications.length, 0);
    });
    test(`${form}: auch vollständige, gültige Bewerbung wird nicht weitergeleitet`, async () => {
      mock = mockDiscord();
      const res = await run(makeRequest(form, { ...VALID[form], _token: TURNSTILE_OK }, [image()]), FULL_ENV);
      assert.equal(res.status, 404);
      assert.equal(mock.calls.length, 0);
      assert.equal(mock.verifications.length, 0);
    });
    test(`${form}: GET, fremde Herkunft und ohne Herkunft ebenfalls 404 disabled`, async () => {
      mock = mockDiscord();
      for (const req of [
        new Request("https://forms.example.workers.dev/submit/" + form),
        makeRequest(form, VALID[form], [image()], { origin: "https://evil.example" }),
        makeRequest(form, VALID[form], [image()], { origin: null })
      ]) {
        const res = await run(req, FULL_ENV);
        assert.equal(res.status, 404);
        assert.deepEqual(await body(res), { error: "disabled" });
      }
      assert.equal(mock.calls.length, 0);
    });
  }
  test("Bewerbungen bleiben aus, auch wenn alle Webhooks und FEEDBACK_OPEN gesetzt sind", async () => {
    mock = mockDiscord();
    for (const form of ["promoter", "helper"]) {
      const res = await run(makeRequest(form, VALID[form], [image()]), { ...ENV, FEEDBACK_OPEN: "1" });
      assert.equal(res.status, 404);
    }
    assert.equal(mock.calls.length, 0);
  });
});

describe("Freunde-Formulare bis Phase 2 geschlossen", () => {
  for (const form of FRIEND_FORMS) {
    test(`${form}: 503 not_open, Körper ungelesen, kein Discord`, async () => {
      mock = mockDiscord();
      const { req, state } = trapRequest(form);
      const res = await run(req, FULL_ENV);
      assert.equal(res.status, 503);
      assert.deepEqual(await body(res), { error: "not_open" });
      assert.equal(state.read, false);
      assert.equal(mock.calls.length, 0);
      assert.equal(mock.verifications.length, 0);
      assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN, "Seite muss die Antwort lesen können");
    });
  }
  test("wiki-upload mit gültigen Daten wird nicht weitergeleitet", async () => {
    mock = mockDiscord();
    const res = await run(makeRequest("wiki-upload", VALID["wiki-upload"], [image()]));
    assert.equal(res.status, 503);
    assert.equal(mock.calls.length, 0);
  });
});

describe("Feedback nur nach ausdrücklicher Freischaltung", () => {
  const { FEEDBACK_OPEN, ...closed } = ENV;
  for (const [label, env] of [["fehlt", closed], ["0", { ...closed, FEEDBACK_OPEN: "0" }], ["true", { ...closed, FEEDBACK_OPEN: "true" }], ["leer", { ...closed, FEEDBACK_OPEN: "" }]]) {
    test(`FEEDBACK_OPEN ${label}: 503 not_open, nichts gesendet`, async () => {
      mock = mockDiscord();
      const { req, state } = trapRequest("feedback");
      const res = await run(req, env);
      assert.equal(res.status, 503);
      assert.deepEqual(await body(res), { error: "not_open" });
      assert.equal(state.read, false);
      assert.equal(mock.calls.length, 0);
    });
  }
  test('FEEDBACK_OPEN "1" mit Turnstile: anonyme Meldung ohne Discord-Namen geht durch', async () => {
    mock = mockDiscord();
    const { discord, ...anon } = VALID.feedback;
    const res = await run(makeRequest("feedback", { ...anon, _token: TURNSTILE_OK }), FULL_ENV);
    assert.equal(res.status, 200);
    assert.equal(mock.calls.length, 1);
    assert.equal(mock.verifications.length, 1, "Turnstile nicht geprüft");
  });
  /* Befund P2 ChatGPT 2 (HQ #13): geplantes Produktionsprofil ohne Secret darf nicht annehmen */
  for (const [label, secret] of [["fehlt", undefined], ["leer", ""]]) {
    test(`FEEDBACK_OPEN "1", TURNSTILE_SECRET ${label}: 503 not_configured, Körper ungelesen, nichts gesendet`, async () => {
      mock = mockDiscord();
      const { TURNSTILE_SECRET, ...env } = FULL_ENV;
      const { req, state } = trapRequest("feedback");
      const res = await run(req, secret === undefined ? env : { ...env, TURNSTILE_SECRET: secret });
      assert.equal(res.status, 503);
      assert.deepEqual(await body(res), { error: "not_configured" });
      assert.equal(state.read, false);
      assert.equal(mock.calls.length, 0);
      assert.equal(mock.verifications.length, 0);
    });
  }
  test("FEEDBACK_OPEN \"1\" mit Secret, aber ohne gültiges Token: 403 captcha, nichts gesendet", async () => {
    mock = mockDiscord();
    const { discord, ...anon } = VALID.feedback;
    const res = await run(makeRequest("feedback", anon), FULL_ENV);
    assert.equal(res.status, 403);
    assert.equal(mock.calls.length, 0);
  });
});

describe("Routing", () => {
  test("Unbekannte und geerbte Namen sind 404 not_found", async () => {
    mock = mockDiscord();
    for (const name of ["constructor", "tostring", "hasownproperty", "unbekannt"]) {
      const res = await run(makeRequest(name, {}));
      assert.equal(res.status, 404);
      assert.deepEqual(await body(res), { error: "not_found" });
    }
  });
  test("Health bleibt erreichbar", async () => {
    const res = await run(new Request("https://forms.example.workers.dev/health", { headers: { Origin: ORIGIN } }));
    assert.equal(res.status, 200);
  });
});

/* Befund P2 ChatGPT 2 (HQ #13): offene Testkopie klar getrennt, nie Deploy-Quelle */
describe("Testkopie des Workers (tests/worker-open.mjs)", () => {
  test("liegt nur im Temp-Verzeichnis, trägt Warnkopf und wird nirgends außerhalb der Tests verwendet", async () => {
    const { OPEN_COPY } = await import("./worker-open.mjs");
    const { tmpdir } = await import("node:os");
    const { readFileSync } = await import("node:fs");
    const { execFileSync } = await import("node:child_process");
    const { fileURLToPath } = await import("node:url");
    assert.ok(OPEN_COPY.startsWith(tmpdir()), OPEN_COPY);
    assert.match(readFileSync(OPEN_COPY, "utf8"), /^\/\* TESTKOPIE .* NIEMALS DEPLOYEN/);
    const root = fileURLToPath(new URL("..", import.meta.url));
    const tracked = execFileSync("git", ["-C", root, "ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean);
    assert.ok(!tracked.some(f => /forms-worker-open/.test(f)), "Testkopie im Repository");
    const users = tracked.filter(f => !f.startsWith("tests/") && /\.(m?js|json|toml|md|ya?ml)$/.test(f))
      .filter(f => /worker-open/.test(readFileSync(root + f, "utf8")));
    assert.deepEqual(users, [], "worker-open außerhalb der Tests erwähnt");
  });
});

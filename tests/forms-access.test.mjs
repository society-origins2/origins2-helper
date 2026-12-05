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
  test('FEEDBACK_OPEN "1": anonyme Meldung ohne Discord-Namen geht durch', async () => {
    mock = mockDiscord();
    const { discord, ...anon } = VALID.feedback;
    const res = await run(makeRequest("feedback", anon));
    assert.equal(res.status, 200);
    assert.equal(mock.calls.length, 1);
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

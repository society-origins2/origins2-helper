// Cloudflare verbietet Zufallswerte (und andere I/O) im globalen Scope eines Workers:
// „Disallowed operation called within global scope … generating random values“.
// Der Worker darf beim Laden des Moduls crypto.getRandomValues nicht aufrufen; der
// Schlüssel für die IP-Zähler entsteht erst bei der ersten Anfrage, einmal je Instanz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ENV, ORIGIN, VALID, makeRequest, mockDiscord } from "./helpers.mjs";

const FORMS = ["feedback", "promoter", "helper", "wiki-upload", "wiki-event", "wiki-icons", "translation"];

test("Modulimport ruft keine Zufallswerte ab; Schlüssel entsteht einmal bei der ersten Anfrage", async () => {
  const original = crypto.getRandomValues;
  let calls = 0, duringImport = true;
  crypto.getRandomValues = function (a) {
    if (duringImport) throw new Error("Disallowed operation called within global scope: generating random values");
    calls++;
    return original.call(crypto, a);
  };
  try {
    // frische Modulinstanz, damit kein Schlüssel aus anderen Tests vorhanden ist
    const { default: worker } = await import("../worker/forms-worker.js?global-scope-" + Date.now());
    duringImport = false;
    assert.equal(calls, 0, "Zufallswerte beim Import");

    // Produktionsprofil geschlossen (ohne FEEDBACK_OPEN/FRIENDS_OPEN): alle sieben Formulare zu, /health erreichbar
    const closed = { ...ENV }; delete closed.FEEDBACK_OPEN;
    const health = await worker.fetch(new Request("https://w.example/health", { headers: { origin: ORIGIN } }), closed);
    assert.equal(health.status, 200);
    for (const f of FORMS) {
      const res = await worker.fetch(makeRequest(f, {}), closed);
      assert.ok([404, 503].includes(res.status), `${f}: ${res.status}`);
      assert.match((await res.json()).error, /^(disabled|not_open)$/, f);
    }
    assert.equal(calls, 0, "geschlossene Wege brauchen keinen Schlüssel");

    // Erster Weg durch die IP-Bremse erzeugt den Schlüssel – genau einmal je Instanz
    const discord = mockDiscord();
    try {
      const open = { ...ENV, TURNSTILE_SECRET: "test-secret" };
      await worker.fetch(makeRequest("feedback", VALID.feedback), open);
      await worker.fetch(makeRequest("feedback", VALID.feedback), open);
    } finally { discord.restore(); }
    assert.equal(calls, 1, "Schlüssel genau einmal erzeugt");
  } finally {
    crypto.getRandomValues = original;
  }
});

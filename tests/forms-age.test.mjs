/* Bewerbungen erst ab 16 (Projektentscheidung LEG-01, 2026-12-05).
   Technisch: Selbstauskunft per Häkchen + Altersgruppe; keine Geburts- oder Ausweisdaten. */
import test, { describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/forms-worker.js";
import { ENV, VALID, mockDiscord, makeRequest, image, body } from "./helpers.mjs";

let discord;
afterEach(() => discord && discord.restore());
const run = req => worker.fetch(req, ENV);
const without = (o, k) => { const c = { ...o }; delete c[k]; return c; };

describe("Altersgrenze 16 für Bewerbungen", () => {
  for (const [form, valid] of [["promoter", VALID.promoter], ["helper", VALID.helper]]) {
    test(`${form}: ohne Altersbestätigung → 400 age_required, nichts gesendet`, async () => {
      discord = mockDiscord();
      for (const fields of [without(valid, "age16"), { ...valid, age16: "0" }, { ...valid, age16: "" }, { ...valid, age16: "ja" }]) {
        const res = await run(makeRequest(form, fields, [image()]));
        assert.equal(res.status, 400);
        assert.equal((await body(res)).error, "age_required");
      }
      assert.equal(discord.calls.length, 0);
    });
    test(`${form}: mit Bestätigung → gesendet, Discord zeigt Selbstauskunft`, async () => {
      discord = mockDiscord();
      const res = await run(makeRequest(form, valid, [image()]));
      assert.equal(res.status, 200);
      const txt = JSON.stringify(discord.calls[0].payload);
      assert.match(txt, form === "promoter" ? /mindestens 16 \(Selbstauskunft\)/ : /Alter ab 16 bestätigt \(Selbstauskunft\)/);
    });
  }
  test("helper: Altersgruppe „unter 16“ → 400 age_required, auch mit Häkchen", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("helper", { ...VALID.helper, age: "unter 16" }, [image()]));
    assert.equal((await body(res)).error, "age_required");
    assert.equal(discord.calls.length, 0);
  });
  test("helper: erlaubte Altersgruppen 16–17 und 18+", async () => {
    discord = mockDiscord();
    for (const age of ["16–17", "18+"]) assert.equal((await run(makeRequest("helper", { ...VALID.helper, age }, [image()]))).status, 200);
  });
  test("keine Geburts- oder Ausweisdaten: solche Felder werden abgelehnt", async () => {
    for (const [form, valid] of [["promoter", VALID.promoter], ["helper", VALID.helper]]) {
      for (const k of ["birthdate", "geburtsdatum", "dob", "id_number"]) {
        const res = await run(makeRequest(form, { ...valid, [k]: "2008-01-01" }, [image()]));
        assert.equal((await body(res)).error, "unexpected_field", form + " " + k);
      }
    }
  });
  test("andere Formulare brauchen keine Altersbestätigung (Tools/Wiki ohne Altersgrenze)", async () => {
    discord = mockDiscord();
    assert.equal((await run(makeRequest("feedback", VALID.feedback))).status, 200);
    assert.equal((await run(makeRequest("wiki-upload", VALID.wikiUpload, [image()]))).status, 200);
    assert.equal((await run(makeRequest("wiki-event", { kind: "release", who: "A", pack: "P" }))).status, 200);
  });
});

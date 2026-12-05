/* Tests für worker/forms-worker.js – ausführen mit:  node --test tests/
   Alle Discord-Aufrufe gehen an einen simulierten Webhook (tests/helpers.mjs). */
import test, { describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker-open.mjs";   // Kopie mit allen Formularen offen (nur Baustein-Tests)
import { ENV, HOOKS, ORIGIN, VALID, mockDiscord, makeRequest, image, fakeImage, body, freshIp } from "./helpers.mjs";

let discord;
afterEach(() => discord && discord.restore());
const run = (req, env = ENV) => worker.fetch(req, env);
const noHookInResponse = async res => {
  const txt = await res.clone().text();
  for (const h of Object.values(HOOKS)) assert.ok(!txt.includes(h), "Antwort enthält Webhook-URL");
  assert.ok(!/discord\.com\/api\/webhooks/.test(txt));
};

describe("Grundlagen & CORS", () => {
  test("GET /health", async () => {
    const res = await run(new Request("https://x.workers.dev/health"));
    assert.equal(res.status, 200);
    assert.deepEqual(await body(res), { ok: true });
  });
  test("Preflight von erlaubter Seite", async () => {
    const res = await run(new Request("https://x.workers.dev/submit/feedback", { method: "OPTIONS", headers: { Origin: ORIGIN } }));
    assert.equal(res.status, 204);
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  });
  test("Preflight von fremder Seite wird abgelehnt", async () => {
    const res = await run(new Request("https://x.workers.dev/submit/feedback", { method: "OPTIONS", headers: { Origin: "https://evil.example" } }));
    assert.equal(res.status, 403);
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), null);
  });
  test("POST von fremder Seite oder ohne Origin: 403, nichts gesendet", async () => {
    discord = mockDiscord();
    for (const origin of ["https://evil.example", ""]) {
      const res = await run(makeRequest("feedback", VALID.feedback, [], { origin }));
      assert.equal(res.status, 403);
    }
    assert.equal(discord.calls.length, 0);
  });
  test("Unbekanntes Formular: 404", async () => {
    const res = await run(makeRequest("hack", VALID.feedback));
    assert.equal(res.status, 404);
  });
  test("Kein Secret gesetzt: 503 not_configured", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("promoter", VALID.promoter, [image()]), { ALLOWED_ORIGINS: ORIGIN });
    assert.equal(res.status, 503);
    assert.equal((await body(res)).error, "not_configured");
    assert.equal(discord.calls.length, 0);
  });
  test("Secret, das kein Discord-Webhook ist, wird nicht benutzt", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", VALID.feedback), { ALLOWED_ORIGINS: ORIGIN, WEBHOOK_FEEDBACK: "https://evil.example/collect" });
    assert.equal(res.status, 503);
    assert.equal(discord.calls.length, 0);
  });
  test("Kein multipart: 400", async () => {
    const res = await run(new Request("https://x.workers.dev/submit/feedback", { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: "{}" }));
    assert.equal(res.status, 400);
  });
  test("GET auf /submit: 405", async () => {
    const res = await run(new Request("https://x.workers.dev/submit/feedback", { headers: { Origin: ORIGIN } }));
    assert.equal(res.status, 405);
  });
});

describe("Feedback", () => {
  test("gültige Meldung ohne Bild → genau eine Discord-Nachricht", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", VALID.feedback));
    assert.equal(res.status, 200);
    assert.deepEqual(await body(res), { ok: true });
    assert.equal(discord.calls.length, 1);
    const c = discord.calls[0];
    assert.equal(c.url, HOOKS.WEBHOOK_FEEDBACK);
    assert.deepEqual(c.payload.allowed_mentions, { parse: [] });
    assert.equal(c.payload.embeds[0].title, "🐞 Bug-Meldung");
    assert.equal(c.payload.embeds[0].fields[0].value, "Upp-Kalkulator");
    assert.equal(c.payload.embeds[0].image, undefined);
  });
  test("mit Bild → Anhang mit sicherem Namen aus der echten Signatur", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", { ...VALID.feedback, type: "idea" }, [image("webp", "../../etc/passwd.png")]));
    assert.equal(res.status, 200);
    const c = discord.calls[0];
    assert.equal(c.files.length, 1);
    assert.equal(c.files[0].name, "screenshot.webp");
    assert.equal(c.files[0].type, "image/webp");
    assert.equal(c.payload.embeds[0].image.url, "attachment://screenshot.webp");
    assert.equal(c.payload.embeds[0].title, "💡 Verbesserungsvorschlag");
  });
  test("@everyone, @here und <@id> werden entschärft", async () => {
    discord = mockDiscord();
    await run(makeRequest("feedback", { ...VALID.feedback, text: "Hallo @everyone und @here und <@123456> und <@&999>", discord: "@everyone" }));
    const raw = JSON.stringify(discord.calls[0].payload);
    assert.ok(!/@everyone|@here|<@\d|<@&\d/.test(raw), raw);
  });
  test("Honeypot gefüllt → still „ok“, nichts gesendet", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", { ...VALID.feedback, website: "spam.example" }));
    assert.equal(res.status, 200);
    assert.equal(discord.calls.length, 0);
  });
  test("zu schnell abgeschickt → ehrliche, wiederholbare Fehlermeldung, nichts gesendet", async () => {
    discord = mockDiscord();
    for (const [elapsed, wait] of [[100, 3], [2500, 1], [null, 3]]) {
      const res = await run(makeRequest("feedback", VALID.feedback, [], { elapsed }));
      assert.equal(res.status, 400);
      const b = await body(res);
      assert.equal(b.error, "too_fast");
      assert.equal(b.ok, undefined);
      assert.equal(b.retry_after, wait);
    }
    assert.equal(discord.calls.length, 0);
  });
  test("Pflichtfelder und erlaubte Werte werden serverseitig geprüft", async () => {
    discord = mockDiscord();
    const cases = [
      [{ text: "kurz" }, "invalid_text"],
      [{ text: "x".repeat(1501) }, "invalid_text"],
      [{ area: "admin" }, "invalid_area"],
      [{ type: "hack" }, "invalid_type"],
      [{ lang: "xx" }, "invalid_lang"],
      [{ discord: "d".repeat(41) }, "invalid_discord"]
    ];
    for (const [patch, code] of cases) {
      const res = await run(makeRequest("feedback", { ...VALID.feedback, ...patch }));
      assert.equal(res.status, 400, code);
      assert.equal((await body(res)).error, code);
    }
    assert.equal(discord.calls.length, 0);
  });
  test("Datei mit falscher Endung/Typ (kein echtes Bild) → 400 bad_file", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", VALID.feedback, [fakeImage()]));
    assert.equal(res.status, 400);
    assert.equal((await body(res)).error, "bad_file");
    assert.equal(discord.calls.length, 0);
  });
  test("Bild über 8 MB → 400 file_too_large", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("feedback", VALID.feedback, [image("png", "gross.png", 8 * 1024 * 1024 + 1)]));
    assert.equal(res.status, 400);
    assert.equal((await body(res)).error, "file_too_large");
  });
  test("zwei Bilder bei Feedback → 400 too_many_files", async () => {
    const res = await run(makeRequest("feedback", VALID.feedback, [image(), image()]));
    assert.equal((await body(res)).error, "too_many_files");
  });
  test("Rate-Limit je IP: 4. Meldung in 10 Min → 429, andere IP geht weiter", async () => {
    discord = mockDiscord();
    const ip = freshIp();
    for (let i = 0; i < 3; i++) assert.equal((await run(makeRequest("feedback", VALID.feedback, [], { ip }))).status, 200);
    const res = await run(makeRequest("feedback", VALID.feedback, [], { ip }));
    assert.equal(res.status, 429);
    const b = await body(res);
    assert.equal(b.error, "rate_limited");
    assert.ok(b.retry_after > 0 && b.retry_after <= 600);
    assert.equal((await run(makeRequest("feedback", VALID.feedback, [], { ip: freshIp() }))).status, 200);
    assert.equal(discord.calls.length, 4);
  });
  test("optionale Cloudflare-Bindung RATE_LIMITER wird beachtet", async () => {
    discord = mockDiscord();
    const env = { ...ENV, RATE_LIMITER: { limit: async () => ({ success: false }) } };
    const res = await run(makeRequest("feedback", VALID.feedback), env);
    assert.equal(res.status, 429);
    assert.equal(discord.calls.length, 0);
  });
});

describe("Promoter-Bewerbung", () => {
  test("gültig → eigener Webhook, Plattform erkannt, Code groß", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("promoter", VALID.promoter, [image("jpg", "ich.jpeg")]));
    assert.equal(res.status, 200);
    const c = discord.calls[0];
    assert.equal(c.url, HOOKS.WEBHOOK_PROMOTER);
    const f = c.payload.embeds[0].fields;
    assert.equal(f[2].value, "KRIEGER1");
    assert.equal(f[3].name, "Kanal (Kick)");
    assert.equal(c.files[0].name, "charakter.jpg");
  });
  test("ohne Bild → 400 file_required", async () => {
    const res = await run(makeRequest("promoter", VALID.promoter));
    assert.equal((await body(res)).error, "file_required");
  });
  test("javascript:-Link oder kein Link → 400 invalid_url", async () => {
    for (const url of ["javascript:alert(1)", "kein link", "ftp://x.de"]) {
      const res = await run(makeRequest("promoter", { ...VALID.promoter, url }, [image()]));
      assert.equal((await body(res)).error, "invalid_url", url);
    }
  });
  test("Referral-Code mit Sonderzeichen → 400", async () => {
    const res = await run(makeRequest("promoter", { ...VALID.promoter, code: "<b>x</b>" }, [image()]));
    assert.equal((await body(res)).error, "invalid_code");
  });
});

describe("Helfer-Bewerbung", () => {
  test("gültig → eigener Webhook, Aufgaben als Klartext", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("helper", VALID.helper, [image("gif")]));
    assert.equal(res.status, 200);
    const c = discord.calls[0];
    assert.equal(c.url, HOOKS.WEBHOOK_HELPER);
    const byName = Object.fromEntries(c.payload.embeds[0].fields.map(f => [f.name, f.value]));
    assert.equal(byName["Möchte helfen bei"], "Screenshots & Daten sammeln, Testen & Fehler melden");
    assert.equal(byName["Sprachen"], "Deutsch, English");
    assert.equal(byName["Gilde"], "Society");
    assert.match(c.payload.embeds[0].footer.text, /Einwilligung erteilt · Seite: EN/);
  });
  test("ohne Einwilligung → 400", async () => {
    const res = await run(makeRequest("helper", { ...VALID.helper, consent: "" }, [image()]));
    assert.equal((await body(res)).error, "consent_missing");
  });
  test("unbekannte Aufgabe/Sprache/Altersgruppe → 400", async () => {
    for (const [patch, code] of [[{ tasks: ["admin"] }, "invalid_tasks"], [{ langs: ["Klingonisch"] }, "invalid_langs"], [{ age: "12" }, "invalid_age"], [{ tasks: [] }, "invalid_tasks"]]) {
      const res = await run(makeRequest("helper", { ...VALID.helper, ...patch }, [image()]));
      assert.equal((await body(res)).error, code);
    }
  });
  test("Mindest-Ausfüllzeit 5 s", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("helper", VALID.helper, [image()], { elapsed: 4000 }));
    assert.equal(res.status, 400);
    assert.equal((await body(res)).error, "too_fast");
    assert.equal(discord.calls.length, 0);
  });
});

describe("Wiki-Sammelstelle", () => {
  test("Teil 1 mit 10 Bildern → Embed + 10 Anhänge an WEBHOOK_WIKI", async () => {
    discord = mockDiscord();
    const files = Array.from({ length: 10 }, (_, i) => image(i % 2 ? "jpg" : "png", `x${i}.png`));
    const res = await run(makeRequest("wiki-upload", { ...VALID.wikiUpload, parts: 2, total: 12 }, files));
    assert.equal(res.status, 200);
    const c = discord.calls[0];
    assert.equal(c.url, HOOKS.WEBHOOK_WIKI);
    assert.equal(c.files.length, 10);
    assert.deepEqual(c.files.map(f => f.name).slice(0, 2), ["bild-1.png", "bild-2.jpg"]);
    assert.equal(c.payload.embeds[0].fields[2].value, "12");
  });
  test("Teil 2 → nur Textzeile, Bildnummern laufen weiter", async () => {
    discord = mockDiscord();
    const res = await run(makeRequest("wiki-upload", { ...VALID.wikiUpload, part: 2, parts: 2, total: 12, offset: 10 }, [image(), image()]));
    assert.equal(res.status, 200);
    const c = discord.calls[0];
    assert.equal(c.payload.embeds, undefined);
    assert.match(c.payload.content, /^↳ Teil 2\/2 – Akrios – Bosse › Normal$/);
    assert.deepEqual(c.files.map(f => f.name), ["bild-11.png", "bild-12.png"]);
  });
  test("11 Bilder in einer Anfrage → 400", async () => {
    const res = await run(makeRequest("wiki-upload", { ...VALID.wikiUpload, total: 11 }, Array.from({ length: 11 }, () => image())));
    assert.equal((await body(res)).error, "too_many_files");
  });
  test("mehr als 10 MB Bilder in einer Anfrage → 400", async () => {
    const big = () => image("png", "b.png", 3.5 * 1024 * 1024);
    const res = await run(makeRequest("wiki-upload", { ...VALID.wikiUpload, total: 3 }, [big(), big(), big()]));
    assert.equal((await body(res)).error, "file_too_large");
  });
  test("ohne WEBHOOK_WIKI → Rückfall auf WEBHOOK_FEEDBACK (wie bisher)", async () => {
    discord = mockDiscord();
    const { WEBHOOK_WIKI, ...env } = ENV;
    const res = await run(makeRequest("wiki-upload", VALID.wikiUpload, [image()]), env);
    assert.equal(res.status, 200);
    assert.equal(discord.calls[0].url, HOOKS.WEBHOOK_FEEDBACK);
  });
  test("Paket-Meldungen take/release/comment/answer", async () => {
    discord = mockDiscord();
    const base = { who: "Akrios", pack: "Bosse › Normal", pfad: "bosses/normal" };
    const cases = [
      [{ kind: "take" }, "🙋 Paket übernommen"],
      [{ kind: "release" }, "↩️ Paket freigegeben"],
      [{ kind: "comment", art: "korrektur", stelle: "Zeile 3", text: "Wert stimmt nicht" }, "💬 Wiki-Daten: korrektur"],
      [{ kind: "answer", frage: "Wie viel HP?", text: "1.000.000" }, "❓ Antwort auf offene Frage"]
    ];
    for (const [patch, title] of cases) {
      const res = await run(makeRequest("wiki-event", { ...base, ...patch }, [], { elapsed: null }));
      assert.equal(res.status, 200, title);
    }
    assert.deepEqual(discord.calls.map(c => c.payload.embeds[0].title), cases.map(c => c[1]));
    // Meldungen sind Nutzerangaben, keine geprüften Datenbank-Aktionen
    assert.ok(discord.calls.every(c => c.payload.embeds[0].footer.text === "Angabe aus dem Formular – nicht mit der Datenbank abgeglichen"));
  });
  test("Backticks im Pfad können den Code-Block nicht verlassen", async () => {
    discord = mockDiscord();
    await run(makeRequest("wiki-event", { kind: "take", who: "A", pack: "P", pfad: "a`@everyone`b" }));
    const v = discord.calls[0].payload.embeds[0].fields[2].value;
    assert.equal((v.match(/`/g) || []).length, 2);
  });
  test("ungültige Meldungsart → 400", async () => {
    const res = await run(makeRequest("wiki-event", { kind: "delete", who: "A", pack: "P" }));
    assert.equal((await body(res)).error, "invalid_kind");
  });
  test("Icon-Namen: Zeilenformat bleibt für icon-namen.ps1 gleich", async () => {
    discord = mockDiscord();
    const rows = [{ id: "icon-001", name: "Drachen*schwert", src: "bosses/normal, #3" }, { id: "icon-002", skip: true, src: "" }];
    const res = await run(makeRequest("wiki-icons", { who: "Akrios", rows: JSON.stringify(rows) }));
    assert.equal(res.status, 200);
    assert.equal(discord.calls[0].payload.embeds[0].description,
      "`icon-001` → **Drachenschwert** (bosses/normal, #3)\n`icon-002` → 🚫 **nicht benötigt (Teil einer Ingame-Textur o. Ä.)**");
  });
  test("Icon-Namen: kaputtes JSON oder ungültige ID → 400", async () => {
    for (const rows of ["{kaputt", JSON.stringify([{ id: "../x", name: "a" }]), JSON.stringify([])]) {
      const res = await run(makeRequest("wiki-icons", { who: "Akrios", rows }));
      assert.equal((await body(res)).error, "invalid_rows");
    }
  });
});

describe("Übersetzer-Tool", () => {
  const file = data => new File([JSON.stringify(data)], "x.json", { type: "application/json" });
  test("Datei wird geprüft und neu geschrieben (fremde Felder fallen weg)", async () => {
    discord = mockDiscord();
    const data = { sprachen: ["de", "en"], items: [{ id: "wpn-01", de: { alt: "Alt", neu: "Neu" }, en: { alt: "Old", bestaetigt: true }, evil: "<script>" }], hack: 1 };
    const res = await run(makeRequest("translation", { who: "Akrios" }, [file(data)]));
    assert.equal(res.status, 200);
    const c = discord.calls[0];
    assert.equal(c.url, HOOKS.WEBHOOK_TRANSLATION);
    const out = JSON.parse(c.files[0].text);
    assert.deepEqual(out.items, [{ id: "wpn-01", de: { alt: "Alt", neu: "Neu" }, en: { alt: "Old", bestaetigt: true } }]);
    assert.equal(out.hack, undefined);
    assert.match(c.files[0].name, /^item-namen_Akrios_\d{4}-\d{2}-\d{2}\.json$/);
  });
  test("kein gültiges JSON → 400 bad_file", async () => {
    const res = await run(makeRequest("translation", { who: "Akrios" }, [new File(["nope"], "x.json", { type: "application/json" })]));
    assert.equal((await body(res)).error, "bad_file");
  });
});

describe("Antworten von Discord", () => {
  test("Discord 429 → 429 mit retry_after an die Seite", async () => {
    discord = mockDiscord(() => new Response(JSON.stringify({ retry_after: 3.2 }), { status: 429 }));
    const res = await run(makeRequest("wiki-upload", VALID.wikiUpload, [image()]));
    assert.equal(res.status, 429);
    assert.equal((await body(res)).retry_after, 4);
  });
  test("Discord-Fehler → 502 ohne Details", async () => {
    discord = mockDiscord(() => new Response("Unknown Webhook " + HOOKS.WEBHOOK_FEEDBACK, { status: 404 }));
    const res = await run(makeRequest("feedback", VALID.feedback));
    assert.equal(res.status, 502);
    await noHookInResponse(res);
  });
  test("Netzwerkfehler zu Discord → 502", async () => {
    discord = mockDiscord(() => { throw new Error("down"); });
    const res = await run(makeRequest("feedback", VALID.feedback));
    assert.equal(res.status, 502);
  });
  test("keine Antwort enthält je eine Webhook-URL", async () => {
    discord = mockDiscord();
    for (const req of [makeRequest("feedback", VALID.feedback), makeRequest("feedback", { text: "x" }), makeRequest("promoter", VALID.promoter, [image()]), makeRequest("helper", VALID.helper, [image()])]) {
      await noHookInResponse(await run(req));
    }
  });
});

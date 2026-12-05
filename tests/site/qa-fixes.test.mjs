/* DEV-01b – Regressionstests zu den Funktionsbefunden der QA (ChatGPT 2, HQ #9, 2026-12-05).
   Reine Logik in einer VM (keine Oberfläche); Browserprüfungen in qa-fixes-e2e.test.mjs.
   Ausführen:  node --test tests/site/qa-fixes.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { loadScripts } from "./load-scripts.mjs";

const memStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
};
const UPP = ["js/i18n.js", "js/data.js", "js/upp.js"];

/* ---------- Preisparser (upp.js, auch vom Skilltree benutzt) ---------- */
test("Preisparser: gültige Schreibweisen, Tausendertrenner DE/EN, Suffixe k/kk/kkk", () => {
  const { parseYang } = loadScripts(UPP);
  const ok = { "1.234.567": 1234567, "1,234,567": 1234567, "1200000": 1200000, "500k": 500000, "1,5kk": 1500000, "1.5kk": 1500000,
    "2kkk": 2e9, " 2 kk ": 2000000, "100,5kk": 100500000, "1.234": 1234, "999": 999, "0,25k": 250 };
  for (const [s, v] of Object.entries(ok)) assert.equal(parseYang(s), v, s);
});

test("Preisparser: Ungültiges ergibt 0 statt Teilwert, Unendlich oder unsichere Zahl", () => {
  const { parseYang } = loadScripts(UPP);
  for (const s of ["12abc", "2kkkk", "1e308kkkk", "1e5", "abc", "", "-5", "1,2,3", "1.23", "12.34.5", "k", "99999999999kkk", "Infinity", null, undefined])
    assert.equal(parseYang(s), 0, String(s));
});

test("Preis im Eingabefeld: verlustfrei hin und zurück (DE und EN)", () => {
  for (const lang of ["de", "en"]) {
    const { parseYang, fmtYangEdit, fmtYang } = loadScripts(UPP, { lang });
    for (const v of [1234567, 100500000, 1500000, 999, 1000, 2500, 123456789012, 50000, 1001])
      assert.equal(parseYang(fmtYangEdit(v)), v, `${lang} ${v} → ${fmtYangEdit(v)}`);
    assert.notEqual(parseYang(fmtYang(1234567)), 1234567, "Anzeigeformat bleibt gerundet (nur Anzeige)");
    const sep = lang === "de" ? "." : ",", dec = lang === "de" ? "," : ".";
    assert.equal(fmtYangEdit(1234567), `1${sep}234${sep}567`, "nicht kürzbar → ganze Zahl mit Trennern");
    assert.equal(fmtYangEdit(1500000), `1${dec}5kk`);
    assert.equal(fmtYangEdit(100500000), `100${dec}5kk`);
  }
});

/* ---------- Gespeicherte Zustände mit falschem Typ ---------- */
test("Speicher mit falschem JSON-Typ: kein Absturz, Werte je Schlüssel geprüft", () => {
  for (const bad of ["null", "[]", "5", '"x"', "true", "{kaputt"]) {
    const localStorage = memStorage({ "o2h.bought": bad, "o2h.uppAlt": bad, "o2h.marketPrices": bad, "o2h.uppState": bad });
    const S = loadScripts(UPP, { globals: { localStorage } });
    assert.deepEqual(JSON.parse(JSON.stringify(S.loadBought())), {}, bad);
    assert.deepEqual(JSON.parse(JSON.stringify(S.lineAlt("schwert-1h-pvp"))), {}, bad);
    assert.deepEqual(JSON.parse(JSON.stringify(S.loadPrices())), {}, bad);
    assert.deepEqual(JSON.parse(JSON.stringify(S.uppState())), {}, bad);
  }
  const localStorage = memStorage({
    "o2h.bought": JSON.stringify({ a: ["mat-01"], b: null, c: [1], d: "x" }),
    "o2h.uppAlt": JSON.stringify({ l1: { 2: "enigma" }, l2: null, l3: ["x"], l4: { 1: 5 } }),
    "o2h.marketPrices": JSON.stringify({ "mat-01": 5000, "mat-02": "7", "mat-03": -1, "mat-04": null, "mat-05": 1e400 }),
    "o2h.uppState": JSON.stringify({ line: 5, cls: "warrior", from: "x", to: 30 })
  });
  const S = loadScripts(UPP, { globals: { localStorage } });
  assert.deepEqual(Object.keys(S.loadBought()), ["a"], "nur gültige Einkaufslisten");
  assert.deepEqual(Object.keys(S.loadAlt()), ["l1"]);
  assert.deepEqual(JSON.parse(JSON.stringify(S.loadPrices())), { "mat-01": 5000 });
  assert.deepEqual(JSON.parse(JSON.stringify(S.uppState())), { cls: "warrior", to: 30 });
});

/* ---------- Sprachwahl bei Direktlinks ---------- */
test("Sprachwechsel zieht ?lang= in der Adresse mit (Neuladen bleibt bei der gewählten Sprache)", () => {
  const calls = [];
  const history = { state: { x: 1 }, replaceState: (st, _t, url) => calls.push([st, url]) };
  const search = "?lang=en&skill=pvm-2";
  const localStorage = memStorage();
  const S = loadScripts(["js/i18n.js"], { search, globals: { history, localStorage, location: { search, hash: "#skilltree", href: "https://example.test/" + search + "#skilltree", origin: "https://example.test" } } });
  assert.equal(S.LANG, "en");
  S.setLang("de");
  assert.equal(calls.length, 1);
  const u = new URL(calls[0][1]);
  assert.equal(u.searchParams.get("lang"), "de");
  assert.equal(u.searchParams.get("skill"), "pvm-2", "andere Parameter bleiben");
  assert.equal(u.hash, "#skilltree", "Anker bleibt");
  assert.deepEqual(calls[0][0], { x: 1 }, "History-Zustand bleibt");
  assert.equal(localStorage.getItem("o2h.lang"), "de");
  // ohne ?lang in der Adresse wird nichts umgeschrieben
  const calls2 = [];
  const T = loadScripts(["js/i18n.js"], { globals: { history: { state: null, replaceState: () => calls2.push(1) } } });
  T.setLang(T.LANG === "de" ? "en" : "de");
  assert.equal(calls2.length, 0);
});

/* ---------- Fischpuzzle: Memoisierung ---------- */
test("Fischpuzzle: kalter und warmer Zwischenspeicher liefern denselben Erwartungswert (auch > 31,75)", () => {
  for (const mask of [63, 95, 111, 119]) {
    const F = loadScripts(["js/fish-solver.js"]);
    const kalt = F.fishE(mask), warm = F.fishE(mask);
    assert.equal(kalt, warm, `Maske ${mask}`);
    assert.ok(Number.isFinite(kalt) && kalt > 31.75, `Maske ${mask}: ${kalt} (vorher auf 31,75 gekappt)`);
  }
  const F = loadScripts(["js/fish-solver.js"]);
  assert.equal(F.fishEDecode(0xFFFF), Infinity);
  assert.equal(F.fishEDecode(1 + 36 * 256), 36);
});

/* ---------- Fischpuzzle: Busy-Zustand und Fehlerpfad ---------- */
function fishUi() {
  const toasts = [];
  const S = loadScripts(["js/i18n.js", "js/fish-solver.js", "js/fishpuzzle.js"], { globals: { toast: m => toasts.push(m) } });
  const ctx = S.__ctx;
  ctx.fpRender = () => {}; ctx.fpSave = () => {}; ctx.fpAfterChange = () => {};
  return { S, ctx, toasts };
}
const deferred = () => { let resolve; const p = new Promise(r => { resolve = r; }); return { p, resolve }; };

test("Fischpuzzle: späte Antwort nach Abbrechen/Rückgängig lässt nichts hängen", async () => {
  const { S, ctx } = fishUi();
  const d = deferred();
  ctx.fpAsk = () => d.p;
  S.fpPick(1);
  assert.equal(S.fp.busy, true);
  S.fpClearPick();                           // wie Abbrechen / Rückgängig / Luxus ± / Speicher-Abgleich
  assert.equal(S.fp.busy, false);
  d.resolve({ best: { mask: 1, discard: false }, target: "L", p: 0.5 });
  await d.p; await new Promise(r => setTimeout(r, 0));
  assert.equal(S.fp.busy, false, "busy bleibt aus");
  assert.equal(S.fp.pick, null);
  assert.equal(S.fp.sug, null, "veraltete Antwort verworfen");
});

test("Fischpuzzle: neue Teilewahl während laufender Anfrage – nur die letzte Antwort zählt", async () => {
  const { S, ctx } = fishUi();
  const a = deferred(), b = deferred();
  const q = [a, b];
  ctx.fpAsk = () => q.shift().p;
  S.fpPick(1); S.fpPick(2);
  b.resolve({ best: { mask: 2 }, target: "L", p: 0.2 });
  await b.p; await new Promise(r => setTimeout(r, 0));
  a.resolve({ best: { mask: 1 }, target: "L", p: 0.9 });
  await a.p; await new Promise(r => setTimeout(r, 0));
  assert.equal(S.fp.pick, 2);
  assert.equal(S.fp.sug.best.mask, 2);
  assert.equal(S.fp.busy, false);
});

test("Fischpuzzle: Rechenfehler → sichtbarer Hinweis, busy aus, Fehlschlag nicht zwischengespeichert", async () => {
  const { S, ctx, toasts } = fishUi();
  let n = 0;
  ctx.fishDecide = () => { n++; throw new Error("kaputt"); };
  const err = console.error; console.error = () => {};
  try {
    S.fpPick(3);
    await new Promise(r => setTimeout(r, 60));
    assert.equal(S.fp.busy, false);
    assert.equal(S.fp.pick, null);
    assert.equal(toasts.length, 1);
    assert.match(toasts[0], /fehlgeschlagen|failed/);
    S.fpPick(3);
    await new Promise(r => setTimeout(r, 60));
    assert.equal(n, 2, "zweiter Versuch rechnet neu statt fehlerhaftes Ergebnis aus dem Cache");
  } finally { console.error = err; }
});

test("Fischpuzzle: Worker antwortet nicht → nach Zeitlimit lokale Berechnung", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { S, ctx } = fishUi();
  const posted = [];
  ctx.fpGetWorker = () => ({ postMessage: m => posted.push(m) });
  ctx.fishDecide = () => ({ best: { mask: 4 }, target: "L", p: 0.1 });
  const p = S.fpAsk("decide", { mask: 0, used: 3, lux: 0 }, 2);
  assert.equal(posted.length, 1);
  t.mock.timers.tick(S.FP_TIMEOUT);
  t.mock.timers.tick(20);
  const r = await p;
  assert.equal(r.best.mask, 4);
  assert.equal(S.fpPending.size, 0, "keine hängende Anfrage");
});

test("Fischpuzzle: postMessage wirft → lokale Berechnung statt offenem Promise", async () => {
  const { S, ctx } = fishUi();
  ctx.fpGetWorker = () => ({ postMessage: () => { throw new Error("DataCloneError"); } });
  ctx.fishDecide = () => ({ best: { mask: 8 }, target: "L", p: 0.3 });
  const r = await S.fpAsk("decide", { mask: 0, used: 4, lux: 0 }, 1);
  assert.equal(r.best.mask, 8);
  assert.equal(S.fpPending.size, 0);
});

/* ---------- Boss-Timer: Alarme bei verzögertem Takt ---------- */
function bossClock(localStorage) {
  let now = Date.UTC(2026, 11, 5, 12, 0, 0);
  class FakeDate extends Date { static now() { return now; } }
  const S = loadScripts(["js/i18n.js", "js/events.js"], { globals: { Date: FakeDate, localStorage } });
  const ctx = S.__ctx, pings = [];
  ctx.ping = strong => pings.push(strong ? "spawn" : "warn");
  const id = S.BOSS_SCHEDULES.find(s => s.world !== false)?.id || S.BOSS_SCHEDULES[0].id;
  localStorage.setItem(S.SOUND_KEY, JSON.stringify([id]));
  let inSec = 0;
  ctx.nextSpawn = () => ({ inSec, atSec: 0, every: 3600 });
  return { S, pings, step: (ms, rest) => { now += ms; inSec = rest; S.tick(); } };
}

test("Boss-Timer: Spawn-Alarm auch wenn der Takt die letzten Sekunden überspringt", () => {
  const { pings, step } = bossClock(memStorage());
  step(0, 10);            // letzter Tick 10 s vor Spawn (Hintergrund gedrosselt)
  step(30000, 3570);      // nächster Tick 20 s nach Spawn – vorher: kein Alarm, weil prev > 3
  assert.deepEqual(pings, ["spawn"]);
  step(1000, 3569);
  assert.deepEqual(pings, ["spawn"], "kein doppelter Alarm");
});

test("Boss-Timer: 5-Minuten-Warnung beim Überschreiten, nicht nach langem Ruhezustand", () => {
  const { pings, step } = bossClock(memStorage());
  step(0, 310); step(20000, 290);
  assert.deepEqual(pings, ["warn"]);
  const z = bossClock(memStorage());
  z.step(0, 10); z.step(10 * 60 * 1000, 3000);      // Rechner 10 min im Ruhezustand
  assert.deepEqual(z.pings, [], "kein verspäteter Alarm");
});

test("Boss-Timer: zwei offene Fenster klingeln nur einmal", () => {
  const shared = memStorage();
  const a = bossClock(shared), b = bossClock(shared);
  a.step(0, 10); b.step(0, 10);
  a.step(15000, 3585); b.step(15000, 3585);
  assert.deepEqual([...a.pings, ...b.pings], ["spawn"]);
});

/* ---------- Kalender: künftige Dauer-Events ---------- */
test("Kalender: Dauer-Event erscheint erst ab Start", () => {
  const box = { innerHTML: "" };
  const fake = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => "" : (k === "length" ? 0 : fake()), apply: () => fake(), set: () => true });
  const document = new Proxy({}, { get: (t, k) => k === "getElementById" ? (id => id === "cal-perm" ? box : fake()) : k === "currentScript" ? null : fake() });
  const S = loadScripts(["js/i18n.js", "js/events.js", "js/calendar-data.js", "js/calendar.js"], { globals: { document } });
  const type = Object.keys(S.EVENT_TYPES)[0];
  S.PERMANENT_EVENTS.length = 0;
  S.PERMANENT_EVENTS.push({ type, from: "2026-12-20", to: "2027-01-10" });
  S.renderPermanent(S.calParse("2026-12-10 12:00"));
  assert.equal(box.innerHTML, "", "vor dem Start unsichtbar");
  S.renderPermanent(S.calParse("2026-12-21 12:00"));
  assert.match(box.innerHTML, /perm-chip/, "während der Laufzeit sichtbar");
  S.renderPermanent(S.calParse("2027-01-11 12:00"));
  assert.equal(box.innerHTML, "", "nach dem Ende unsichtbar");
});

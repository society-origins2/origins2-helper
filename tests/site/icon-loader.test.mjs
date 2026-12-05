/* DEV-01b / QA-Review PR #7 (P1): Nachlader für die Icon-Daten (js/icons-data.js)
   Deterministisch mit DOM- und Timer-Attrappen: es wird kein Browser gebraucht. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { ROOT } from "./load-scripts.mjs";

const LOADER = readFileSync(ROOT + "js/icons-data.js", "utf8");
const FULL = readFileSync(ROOT + "js/icons-data-full.js", "utf8");

/* frischer „Browser“ mit Skript-Attrappen; Zeit steuert der Test über mock.timers */
function browser() {
  const scripts = [];
  const head = { appendChild(el) { el.parentNode = head; scripts.push(el); } };
  const document = {
    currentScript: { src: "https://example.test/js/icons-data.js?v=1" },
    head,
    createElement: () => { const el = { remove() { el.removed = true; } }; return el; }
  };
  const ctx = { document, URL, Promise, setTimeout: (...a) => setTimeout(...a), clearTimeout: (...a) => clearTimeout(...a) };
  ctx.self = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(LOADER, ctx);
  const live = () => scripts.filter(s => !s.removed);
  /* das Datenskript „kommt an“: wirklich ausführen, dann onload wie im Browser */
  const arrive = el => { vm.runInContext(FULL, ctx); el.onload(); };
  return { ctx, scripts, live, arrive, call: ms => vm.runInContext(`loadItemIconData(${ms ?? ""})`, ctx) };
}

test("lädt einmal, liefert Data-URLs und lädt danach nie erneut", async () => {
  const b = browser();
  const p = b.call();
  assert.equal(b.scripts.length, 1);
  assert.match(b.scripts[0].src, /^https:\/\/example\.test\/js\/icons-data-full\.js\?v=/);
  b.arrive(b.scripts[0]);
  assert.equal(await p, true);
  assert.match(vm.runInContext('itemIconDataUrl("mat-01")', b.ctx), /^data:image\/png;base64,/);
  assert.equal(vm.runInContext('itemIconDataUrl("gibt-es-nicht")', b.ctx), null);
  assert.equal(await b.call(), true);
  assert.equal(b.scripts.length, 1, "kein zweites Skript");
});

test("parallele Klicks teilen sich ein Skript", async () => {
  const b = browser();
  const ps = [b.call(), b.call(), b.call()];
  assert.equal(b.scripts.length, 1);
  b.arrive(b.scripts[0]);
  assert.deepEqual(await Promise.all(ps), [true, true, true]);
});

test("Zeitlimit: Aufrufer bekommt false, Skript bleibt, kein zweites Skript; verspäteter Erfolg wird genutzt", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const b = browser();
  const p1 = b.call(100);
  t.mock.timers.tick(100);
  assert.equal(await p1, false);
  assert.equal(b.live().length, 1, "erstes Skript nicht entfernt (lädt weiter)");
  const p2 = b.call(100);                            // erneuter Klick während es noch lädt
  assert.equal(b.scripts.length, 1, "kein paralleles zweites Skript → kein Doppel-Ausführen");
  b.arrive(b.scripts[0]);                            // kommt verspätet an
  assert.equal(await p2, true);
  assert.equal(await b.call(), true);
  assert.equal(b.scripts.length, 1);
});

test("Netzfehler: Element entfernt, nächster Klick versucht es neu", async () => {
  const b = browser();
  const p1 = b.call();
  b.scripts[0].onerror();
  assert.equal(await p1, false);
  assert.equal(b.scripts[0].removed, true);
  const p2 = b.call();
  assert.equal(b.scripts.length, 2, "neuer Versuch");
  b.arrive(b.scripts[1]);
  assert.equal(await p2, true);
});

test("Skript geladen, aber ohne Daten (z. B. Fehlerseite) → wie Fehler, Wiederholung möglich", async () => {
  const b = browser();
  const p1 = b.call();
  b.scripts[0].onload();                             // nichts ausgeführt
  assert.equal(await p1, false);
  assert.equal(b.scripts[0].removed, true);
  const p2 = b.call();
  assert.equal(b.scripts.length, 2);
  b.arrive(b.scripts[1]);
  assert.equal(await p2, true);
});

test("Datenskript doppelt ausgeführt → kein Fehler, Daten unverändert", () => {
  const ctx = { }; ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext(FULL, ctx);
  const first = ctx.ITEM_ICON_DATA;
  assert.doesNotThrow(() => vm.runInContext(FULL, ctx));
  assert.equal(ctx.ITEM_ICON_DATA, first);
  assert.ok(Object.keys(first).length > 50);
});

test("gemischter Cache: alte icons-data.js (const mit Daten) + neues Datenskript → kein Fehler", () => {
  const ctx = {}; ctx.self = ctx; vm.createContext(ctx);
  vm.runInContext('const ITEM_ICON_DATA = { "mat-01": "data:alt" };', ctx);   // Form der alten Datei
  assert.doesNotThrow(() => vm.runInContext(FULL, ctx));
  assert.equal(vm.runInContext('ITEM_ICON_DATA["mat-01"]', ctx), "data:alt");
});

test("gemischter Cache: neuer Export-Code findet Daten der alten icons-data.js ohne Nachlader", () => {
  // upp.js-Helfer ohne geladenen Nachlader, aber mit alter globaler Datendatei
  const ctx = { MATERIALS: { "mat-01": { icon: "assets/items/mat-01.png" } } }; vm.createContext(ctx);
  const src = readFileSync(ROOT + "js/upp.js", "utf8");
  const fn = src.slice(src.indexOf("function exportIconSrc"), src.indexOf("async function prepareExportIcons"));
  const info = src.slice(src.indexOf("function itemInfo"), src.indexOf("function itemName"));
  vm.runInContext(info + fn, ctx);
  assert.equal(vm.runInContext('exportIconSrc("mat-01")', ctx), "assets/items/mat-01.png", "ohne Daten: Bilddatei");
  vm.runInContext('var ITEM_ICON_DATA = { "mat-01": "data:alt" };', ctx);
  assert.equal(vm.runInContext('exportIconSrc("mat-01")', ctx), "data:alt", "alte Daten werden genutzt");
});

/* Lädt die Browser-Skripte der Seite (klassische <script>-Dateien ohne Module)
   in einen eigenen VM-Kontext, damit ihre reinen Rechenfunktionen ohne Browser
   getestet werden können. DOM, localStorage usw. sind nur Attrappen – die Tests
   prüfen ausschließlich Logik und Daten, keine Oberfläche. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

function fakeElement() {
  return new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => "" : (k === "length" ? 0 : fakeElement()),
    apply: () => fakeElement(),
    set: () => true
  });
}

/* globals: zusätzliche/ersetzte Browser-Attrappen (z. B. eigener localStorage, history, Date).
   Rückgabe: alle obersten Namen der Skripte; __ctx ist der globale Kontext (zum Ersetzen von
   Funktionsdeklarationen wie fpAsk/ping in Tests). */
export function loadScripts(files, { search = "", lang = "de", globals = {} } = {}) {
  const store = new Map();
  const ctx = {
    console, Math, Date, JSON, Intl, URL, URLSearchParams, Promise, setTimeout, clearTimeout,
    location: { search, hash: "", href: "https://example.test/" + search, origin: "https://example.test" },
    navigator: { language: lang, languages: [lang] },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    document: new Proxy({}, { get: (t, k) => k === "currentScript" ? null : fakeElement() }),
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; }, matchMedia: () => ({ matches: false, addEventListener() {} }),
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    history: { state: null, replaceState() {}, pushState() {} },
    ...globals
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  // Alle Dateien als EIN Skript ausführen: so sehen sie gegenseitig ihre const/let-Namen wie im Browser.
  const code = files.map(f => readFileSync(ROOT + f, "utf8")).join("\n;\n");
  const names = new Set([...code.matchAll(/^(?:const|let|var|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
  // auch Mehrfach-Deklarationen wie „const FW = 6, FH = 4, FULL = …“ (Fehltreffer sind harmlos: typeof-Schutz unten)
  for (const m of code.matchAll(/^(?:const|let|var)\s+([^\n]*)/gm))
    for (const n of m[1].matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=(?!=)/g)) names.add(n[1]);
  vm.runInContext(code + `\n;globalThis.__exports = { ${[...names].map(n => `get ${n}() { return typeof ${n} === "undefined" ? undefined : ${n}; }`).join(", ")}, get __ctx() { return globalThis; } };`, ctx, { filename: files.join("+") });
  return ctx.__exports;
}

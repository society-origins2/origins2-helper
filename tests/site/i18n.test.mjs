/* DEV-01b – Sprachen: jeder Text muss auf Deutsch UND Englisch vorhanden sein,
   und jeder im HTML verwendete Schlüssel muss existieren. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { loadScripts, ROOT } from "./load-scripts.mjs";

const { I18N } = loadScripts(["js/i18n.js"]);
const de = Object.keys(I18N.de), en = Object.keys(I18N.en);

test("i18n: DE und EN haben dieselben Schlüssel", () => {
  const onlyDe = de.filter(k => !(k in I18N.en)), onlyEn = en.filter(k => !(k in I18N.de));
  assert.equal(onlyDe.length + onlyEn.length, 0, `nur DE: ${onlyDe.join(", ")} | nur EN: ${onlyEn.join(", ")}`);
});

test("i18n: gleiche Platzhalter {a},{b}… in beiden Sprachen, keine leeren Texte", () => {
  const ph = s => (String(s).match(/\{[a-z]\}/g) || []).sort().join("");
  const bad = [];
  for (const k of de) {
    if (!(k in I18N.en)) continue;
    const a = I18N.de[k], b = I18N.en[k];
    if (typeof a === "string" && typeof b === "string") {
      if (ph(a) !== ph(b)) bad.push(`${k}: ${ph(a)} ≠ ${ph(b)}`);
      if (!a.trim() || !b.trim()) bad.push(`${k}: leer`);
    }
  }
  assert.equal(bad.length, 0, bad.join("\n"));
});

test("i18n: alle data-i18n-Schlüssel der Hauptseite existieren", () => {
  const html = readFileSync(ROOT + "index.html", "utf8");
  const keys = new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]));
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) for (const part of m[1].split(/[;,]/)) { const k = part.split(":")[1]; if (k) keys.add(k.trim()); }
  const missing = [...keys].filter(k => !(k in I18N.de));
  assert.equal(missing.length, 0, `fehlend: ${missing.join(", ")}`);
});

test("i18n: alle t(\"…\")-Aufrufe in js/ verweisen auf vorhandene Schlüssel", () => {
  const missing = new Set();
  for (const f of readdirSync(ROOT + "js").filter(f => f.endsWith(".js"))) {
    const src = readFileSync(ROOT + "js/" + f, "utf8");
    // dynamische Präfixe wie t("cl." + x) überspringen
    for (const m of src.matchAll(/\bt\(\s*"([a-zA-Z0-9_.-]+)"/g)) if (!m[1].endsWith(".") && !(m[1] in I18N.de)) missing.add(`${f}: ${m[1]}`);
  }
  assert.equal(missing.size, 0, [...missing].join("\n"));
});

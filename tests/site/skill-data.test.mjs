// Skilltree-Daten (REL-02 / DATA-02): Boni aus der offiziellen Origins2-Präsentation (Abschnitt 36),
// Materialien, Voraussetzungen, Schlüssel und Yang-Status unverändert. Prüft nur Dateien im Repository, kein Netz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const ROOT = new URL("../..", import.meta.url).pathname;
const ctx = {};
vm.runInNewContext(readFileSync(ROOT + "js/skill-data.js", "utf8") + ";this.T=SKILL_TREE;this.K=SKILL_KEY;this.Y=SKILL_YANG", ctx);
const { T, K, Y } = ctx;
const BR = ["pvm", "pvp", "yohara"];
const sha = x => createHash("sha256").update(JSON.stringify(x)).digest("hex");

test("Skilltree: Materialien, Icons und Voraussetzungen wie abgenommen (Stand 5262ace)", () => {
  const canon = BR.map(b => [b, T[b].requires, T[b].nodes.map(n => [n.icon, Object.entries(n.mats)])]);
  assert.equal(sha(canon), "1d7ddf5a76116f1a0947cd2597d09ccd4e721506adb7a6faf425a8587bd2a147", "Materialzuordnung/Voraussetzung verändert");
  assert.equal(sha([K.yang, K.minLevel, Object.entries(K.mats)]), "598ae2ea0b6ef093e2e1d59b02326f6984c2a7ef121c5136fe1d26f3e5668e57", "Schlüssel verändert");
  assert.deepEqual(JSON.parse(JSON.stringify([T.pvp.requires, T.yohara.requires])), [{ branch: "pvm", upto: 1 }, { branch: "pvm", upto: 9 }]);
});

test("Skilltree: Yang-Kosten der Stufen bleiben unbekannt (nicht 0, nicht erfunden)", () => {
  assert.equal(Y, null);
});

test("Skilltree: alle 27 Stufen mit Boni DE/EN, 46 Bonuszeilen (24/9/13) laut offizieller Präsentation", () => {
  const lines = { pvm: 0, pvp: 0, yohara: 0 };
  for (const b of BR) {
    assert.equal(T[b].nodes.length, 9);
    for (const n of T[b].nodes) {
      assert.ok(n.bonus.trim() && n.bonusEn.trim(), n.icon);
      const de = n.bonus.split(" · "), en = n.bonusEn.split(" · ");
      assert.equal(de.length, en.length, n.icon + ": gleiche Zahl an Boni DE/EN");
      // jeder Bonus hat einen Zahlenwert, und DE nennt dieselben Zahlen wie EN
      en.forEach((e, i) => assert.deepEqual(de[i].match(/\d+/g), e.match(/\d+/g), `${n.icon}: ${de[i]} ↔ ${e}`));
      lines[b] += en.length;
    }
  }
  assert.deepEqual(lines, { pvm: 24, pvp: 9, yohara: 13 });
});

test("Skilltree: Stichproben der offiziellen Boni (Zuordnung über Voraussetzungskette und Icon)", () => {
  const en = (b, i) => T[b].nodes[i - 1].bonusEn;
  assert.equal(en("pvm", 1), "Max. HP +2000 · 10% Chance to drop double the Items");   // Healing (Grundlage)
  assert.equal(en("pvm", 9), "Strong against dungeon monsters +10% · Average Damage (PVM) 5%");
  assert.equal(en("pvp", 9), "Strong against All Races +5%");
  assert.equal(en("yohara", 3), "5 Sung Ma's will (INT)");                                  // Focus: Zielscheiben-Icon
  assert.equal(en("yohara", 4), "5 Sung Ma's will (RES)");                                  // Resilience: Faust-Icon
  assert.equal(en("yohara", 7), "Strong against Yohara Bosses +10% · 5 Sung Ma's will (INT)"); // Bane: Totenkopf
  assert.equal(en("yohara", 8), "Strong against Yohara Metin Stones +10% · 5 Sung Ma's will (RES)"); // Breaker
});

/* ---------- Layout nach dem überarbeiteten Ingame-Fenster (Referenz-Screenshot 2026-12-07) ---------- */
const VB = { w: 520, h: 310 }, R = 17;
const all = BR.flatMap(b => T[b].nodes.map((n, i) => ({ b, i: i + 1, ...n })));

test("Skilltree-Layout: PvP links, PvM Mitte, Yohara rechts; je neun Knoten im Rahmen", () => {
  const xs = b => T[b].nodes.map(n => n.x);
  assert.ok(Math.max(...xs("pvp")) < Math.min(...xs("pvm")), "PvP vollständig links von PvM");
  assert.ok(Math.max(...xs("pvm")) < Math.min(...xs("yohara")), "Yohara vollständig rechts von PvM");
  const html = readFileSync(ROOT + "index.html", "utf8");
  assert.match(html, /<svg id="st-svg" viewBox="0 0 520 310"/);
  for (const n of all) {
    assert.ok(n.x - R >= 0 && n.x + R <= VB.w && n.y - R - 10 >= 0 && n.y + R <= VB.h, `${n.b}-${n.i} im Rahmen (inkl. Markierung)`);
    const [lx, ly] = n.lab || [0, 28];
    assert.ok(n.x + lx - 7 >= 0 && n.x + lx + 7 <= VB.w && n.y + ly + 7 <= VB.h, `${n.b}-${n.i}: Nummer im Rahmen`);
  }
});

test("Skilltree-Layout: keine überlappenden Knoten, Nummern frei von fremden Knoten", () => {
  for (const a of all) for (const c of all) {
    if (a === c) continue;
    assert.ok(Math.hypot(a.x - c.x, a.y - c.y) > 2 * (R + 8), `${a.b}-${a.i} ↔ ${c.b}-${c.i}: Tippflächen (r = R + 8) überlappen`);
    const [lx, ly] = a.lab || [0, 28];
    assert.ok(Math.hypot(a.x + lx - c.x, a.y + ly - c.y) > R + 7, `Nummer ${a.b}-${a.i} überdeckt ${c.b}-${c.i}`);
  }
});

test("Skilltree-Layout: Verbindungen als Kette 1 → 9 je Zweig, alle 27 Icons einmal verwendet", () => {
  const chain = Array.from({ length: 8 }, (_, i) => [i + 1, i + 2]);
  for (const b of BR) assert.deepEqual(JSON.parse(JSON.stringify(T[b].edges)), chain, b);
  const icons = all.map(n => n.icon);
  assert.equal(new Set(icons).size, 27);
  for (const b of BR) T[b].nodes.forEach((n, i) => assert.equal(n.icon, `assets/skill/${b}-${i + 1}.png`));
});

// GPT 2 S1: Sichtbare Teile (Icon, Nummer) haben Vorrang vor der unsichtbaren Tippfläche eines anderen Knotens.
test("Skilltree S1: stNodeAt bevorzugt sichtbare Teile vor fremder Tippfläche", () => {
  const src = readFileSync(ROOT + "js/skilltree.js", "utf8").match(/function stNodeAt\([\s\S]*?\n\}/)[0];
  const node = id => ({ id });
  const el = (cls, owner) => ({ classList: { contains: c => c === cls }, closest: s => (s === ".st-node" ? owner : null) });
  const run = (target, stack) => vm.runInNewContext(src + ";stNodeAt(target, 5, 5)", { target, document: stack === undefined ? {} : { elementsFromPoint: () => stack } });
  const pvm2 = node("pvm2"), pvm3 = node("pvm3");
  const hit3 = el("st-hit", pvm3), badge2 = el("st-badge-rect", pvm2), ring3 = el("st-ring", pvm3), bg = el("st-tree", null);
  assert.equal(run(badge2, [badge2]), pvm2, "Treffer auf sichtbare Nummer: eigener Knoten");
  assert.equal(run(hit3, [hit3, badge2, bg]), pvm2, "fremde Tippfläche über Nummer 2: Nummer gewinnt");
  assert.equal(run(hit3, [hit3, ring3, bg]), pvm3, "eigene Tippfläche über eigenem Icon");
  assert.equal(run(hit3, [hit3, bg]), pvm3, "nur Tippfläche: deren Knoten (Randbereich bleibt nutzbar)");
  assert.equal(run(hit3, undefined), pvm3, "ohne elementsFromPoint: bisheriges Verhalten");
  assert.equal(run(bg, [bg]), null, "Hintergrund: kein Knoten");
});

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

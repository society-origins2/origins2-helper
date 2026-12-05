/* DEV-01b – Upp-Rechner: Datenintegrität und Simulation (js/data.js, js/upp.js)
   Prüft NICHT, ob die Spielwerte stimmen (das ist DATA-01), sondern dass die
   vorhandenen Daten vollständig/konsistent sind und die Rechnung korrekt ist. */
import test from "node:test";
import assert from "node:assert/strict";
import { loadScripts } from "./load-scripts.mjs";

const S = loadScripts(["js/i18n.js", "js/data.js", "js/upp.js"]);
const lines = Object.entries(S.UPGRADE_LINES);

/* deterministischer Zufall (Mulberry32), damit Tests reproduzierbar sind */
function seeded(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lastPos = line => (line.stages.length - 1) * 10 + 9;

test("Upp-Daten: jede Reihe ist vollständig und verweist nur auf bekannte IDs", () => {
  assert.ok(lines.length >= 13, "mindestens die 13 bekannten PvP-Reihen");
  for (const [id, line] of lines) {
    assert.ok(line.name && line.nameEn, `${id}: Name DE/EN`);
    assert.ok(S.EQUIP_SLOTS[line.slot], `${id}: Slot ${line.slot} bekannt`);
    for (const c of line.classes) assert.ok(S.CLASSES[c], `${id}: Klasse ${c} bekannt`);
    line.stages.forEach((st, i) => {
      assert.ok(S.WEAPONS[st.item] || S.ARMORS[st.item], `${id}[${i}]: Item ${st.item} bekannt`);
      assert.equal(st.ups.length, 9, `${id}[${i}]: 9 Upp-Stufen (+0→+9)`);
      st.ups.forEach((u, j) => {
        assert.ok(u.chance > 0 && u.chance <= 100, `${id}[${i}].ups[${j}]: Chance 0<c≤100`);
        assert.ok(u.pity === null || (Number.isInteger(u.pity) && u.pity >= 1), `${id}[${i}].ups[${j}]: Pity null oder ≥1`);
        assert.ok(Number.isFinite(u.yang) && u.yang >= 0, `${id}[${i}].ups[${j}]: Yang`);
        for (const m in u.mats) { assert.ok(S.MATERIALS[m], `${id}[${i}].ups[${j}]: Material ${m} bekannt`); assert.ok(u.mats[m] > 0); }
      });
      if (i === 0) assert.equal(st.craft, null, `${id}: erste Stufe ohne Herstellung`);
      else {
        assert.ok(st.craft && Number.isFinite(st.craft.yang), `${id}[${i}]: Herstellung vorhanden`);
        for (const m in st.craft.mats) assert.ok(S.MATERIALS[m], `${id}[${i}].craft: Material ${m} bekannt`);
      }
      if (st.alt) for (const [k, arr] of Object.entries(st.alt)) {
        assert.equal(arr.length, 9, `${id}[${i}].alt.${k}: 9 Einträge`);
        arr.forEach(m => { for (const x in m) assert.ok(S.MATERIALS[x], `${id}[${i}].alt.${k}: Material ${x} bekannt`); });
      }
    });
  }
});

test("Upp-Daten: jedes Material hat Namen DE/EN und ein Icon", () => {
  for (const [id, m] of Object.entries(S.MATERIALS)) {
    assert.ok(m.name && m.nameEn, `${id}: Name DE/EN`);
    assert.ok(m.icon, `${id}: Icon`);
  }
});

test("Simulation: Mindestkosten = jeder Versuch gelingt", () => {
  for (const [id, line] of lines) {
    const to = lastPos(line);
    const min = S.minimumCost(line, 0, to);
    let yang = 0, attempts = 0;
    line.stages.forEach((st, i) => { if (i > 0) yang += st.craft.yang; st.ups.forEach(u => { yang += u.yang; attempts++; }); });
    assert.equal(min.fails, 0, id);
    assert.equal(min.attempts, attempts, `${id}: ein Versuch je Stufe`);
    assert.equal(min.yang, yang, `${id}: Yang-Summe inkl. Herstellung`);
  }
});

test("Simulation: Pity garantiert Abschluss auch bei ständigem Pech (Ziel wird erreicht)", () => {
  for (const [id, line] of lines) {
    const ups = line.stages.flatMap(s => s.ups);
    // ohne Herabstufung: JEDE Stufe braucht bei Dauerpech genau pity+1 Versuche (100 %-Stufen: 1).
    // Exakte Gleichheit beweist, dass jede Stufe bis zum Ziel durchlaufen wurde.
    const exact = ups.reduce((a, u) => a + (u.chance === 100 ? 1 : u.pity + 1), 0);
    assert.ok(ups.every(u => u.chance === 100 || u.pity != null), `${id}: jede unsichere Stufe hat Pity`);
    const r = S.simulateOnce(line, 0, lastPos(line), false, () => 0.999999);
    assert.equal(r.attempts, exact, `${id}: ${r.attempts} = ${exact}`);
    assert.equal(r.fails, exact - ups.length, `${id}: Fehlversuche`);
    // mit Herabstufung: die Schleife endet nur über „Ziel erreicht“ oder den Sicherheitszähler (100000
    // Durchläufe = Versuche + Herstellungen). Bleibt die Summe darunter, wurde das Ziel erreicht.
    const d = S.simulateOnce(line, 0, lastPos(line), true, () => 0.999999);
    assert.ok(d.attempts + line.stages.length < 100000, `${id}: Herabstufung endet am Ziel (${d.attempts})`);
    assert.ok(d.attempts >= exact, `${id}: Herabstufung nie billiger`);
  }
});

test("Simulation: Mittelwert stimmt mit exaktem Erwartungswert überein (eine Stufe)", () => {
  // Stufe mit Chance c und Pity p: Erfolg spätestens im (p+1)-ten Versuch
  const c = 0.7, p = 2;
  const line = { stages: [{ craft: null, ups: [
    ...Array.from({ length: 8 }, () => ({ yang: 0, chance: 100, pity: null, mats: {} })),
    { yang: 1, chance: c * 100, pity: p, mats: { x: 1 } }
  ] }, { craft: { yang: 0, mats: {} }, ups: [] }] };
  let exact = 0;
  for (let n = 1; n <= p + 1; n++) exact += n * (n <= p ? Math.pow(1 - c, n - 1) * c : Math.pow(1 - c, p));
  const rnd = seeded(42); let sum = 0; const N = 40000;
  for (let i = 0; i < N; i++) sum += S.simulateOnce(line, 8, 9, false, rnd).mats.x;
  assert.ok(Math.abs(sum / N - exact) < 0.02, `Mittel ${sum / N} ≈ ${exact}`);
});

test("Simulation: Herabstufung kostet nie weniger als ohne", () => {
  const [, line] = lines[0];
  const a = seeded(7), b = seeded(7);
  let without = 0, withDg = 0;
  for (let i = 0; i < 2000; i++) { without += S.simulateOnce(line, 0, lastPos(line), false, a).attempts; withDg += S.simulateOnce(line, 0, lastPos(line), true, b).attempts; }
  assert.ok(withDg >= without, `${withDg} ≥ ${without}`);
});

test("percentile", () => {
  assert.equal(S.percentile([], 0.9), 0);
  assert.equal(S.percentile([5], 0.9), 5);
  const arr = Array.from({ length: 10 }, (_, i) => i + 1);
  assert.equal(S.percentile(arr, 0.9), 9);
  assert.equal(S.percentile(arr, 1), 10);
});

test("Enigma-Alternative ersetzt nur die Materialien der gewählten Stufe", () => {
  const found = lines.find(([, l]) => l.stages.some(s => s.alt));
  assert.ok(found, "mindestens eine Reihe mit Alternative");
  const [, line] = found;
  const i = line.stages.findIndex(s => s.alt);
  const key = Object.keys(line.stages[i].alt)[0];
  const eff = S.effectiveLine(line, { [i]: key });
  eff.stages[i].ups.forEach((u, j) => { assert.deepEqual(u.mats, line.stages[i].alt[key][j] || {}); assert.equal(u.yang, line.stages[i].ups[j].yang); });
  eff.stages.forEach((s, k) => { if (k !== i) assert.equal(s, line.stages[k]); });
  assert.equal(S.effectiveLine(line, {}), line);
});

test("Materialreihenfolge enthält alle IDs genau einmal", () => {
  for (const [id, line] of lines) {
    const to = lastPos(line);
    const ids = Object.keys(S.minimumCost(line, 0, to).mats);
    const order = S.orderedMatIds(line, 0, to, ids);
    assert.equal(new Set(order).size, order.length, id);
    for (const x of ids) assert.ok(order.includes(x), `${id}: ${x}`);
  }
});

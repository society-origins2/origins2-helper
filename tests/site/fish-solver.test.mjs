/* DEV-01b – Fischpuzzle-Löser (js/fish-solver.js)
   Prüft Regeln, Platzierungen, Grenzfälle und stichprobenartig die
   vorberechneten Tabellen gegen die exakte Rechnung. */
import test from "node:test";
import assert from "node:assert/strict";
import { loadScripts } from "./load-scripts.mjs";

const F = loadScripts(["js/fish-solver.js"]);
const FULL = (1 << 24) - 1;
const pop = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
function seeded(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test("Truhen-Grenzen wie bestätigt: L bis 10, M bis 24", () => {
  assert.equal(JSON.stringify(F.FISH_TIERS.map(t => [t.key, t.max])), JSON.stringify([["L", 10], ["M", 24], ["S", 999]]));
  assert.equal(F.FULL, FULL);
});

test("Platzierungen: Anzahl je Form auf dem 6×4-Brett, alle im Brett und ohne Drehung", () => {
  const expected = { 1: 12, 2: 24, 3: 15, 4: 15, 5: 15, 6: 12, 7: 12 };
  for (const [s, n] of Object.entries(expected)) {
    const pl = F.FISH_PL[s];
    assert.equal(pl.length, n, `Form ${s}`);
    for (const p of pl) {
      assert.equal(p.mask & ~FULL, 0, "innerhalb des Bretts");
      assert.equal(pop(p.mask), F.FISH_SHAPES[s].length, "Zellenzahl = Form");
      assert.ok(p.mask & (1 << p.at), "erste Zelle gehört zum Teil");
    }
    assert.equal(new Set(pl.map(p => p.mask)).size, n, `Form ${s}: keine doppelten Lagen`);
  }
});

test("fishP Grenzfälle", () => {
  assert.equal(F.fishP(0, 0, 0), 1, "volles Brett = geschafft");
  assert.equal(F.fishP(1, 0, 0), 0, "keine Versuche übrig");
  assert.equal(F.fishP(FULL, 3, 0), 0, "24 Felder in 3 Zügen unmöglich");
  // ein freies Feld, ein Versuch: nur das Einzelfeld (Form 2) passt → 1/6
  assert.ok(Math.abs(F.fishP(1, 1, 0) - 1 / 6) < 1e-12);
  // mit Luxus-Truhe kann ein 2×3-Loch sicher in einem Zug gefüllt werden
  const hole = F.FISH_PL[7][0].mask;
  assert.equal(F.fishP(hole, 1, 1), 1);
});

test("fishDecide liefert immer eine erlaubte Entscheidung", () => {
  const rnd = seeded(2024);
  for (let i = 0; i < 60; i++) {
    // zufälliges, teilweise belegtes Brett durch zufällig gelegte Teile
    let mask = 0;
    for (let j = 0; j < 4 + (i % 4); j++) {
      const s = 1 + Math.floor(rnd() * 6);
      const free = F.FISH_PL[s].filter(p => (p.mask & mask) === 0);
      if (free.length) mask |= free[Math.floor(rnd() * free.length)].mask;
    }
    const state = { mask, used: 10 + (i % 8), lux: i % 3 };   // L vorbei → schnelle Pfade
    const s = i % 5 === 0 && state.lux > 0 ? 7 : 1 + Math.floor(rnd() * 6);
    const r = F.fishDecide(state, s);
    assert.ok(r && r.best, "Entscheidung vorhanden");
    assert.equal(r.best.mask & mask, 0, "keine Überlappung mit belegten Feldern");
    if (!r.best.discard) assert.ok(F.FISH_PL[s].some(p => p.mask === r.best.mask), "gültige Lage der gezogenen Form");
    assert.ok(["L", "M", "S"].includes(r.target));
    if (r.p != null) assert.ok(r.p >= 0 && r.p <= 1, "Chance zwischen 0 und 1");
  }
});

test("Leeres Brett: Tabelle FISH_OPEN ist plausibel", () => {
  for (const [lux, rows] of Object.entries(F.FISH_OPEN)) for (const [k, r] of Object.entries(rows)) {
    assert.ok(r.p >= 0 && r.p <= 1, `lux ${lux}, k ${k}`);
    for (const [s, [at, p]] of Object.entries(r.s)) {
      assert.ok(p >= 0 && p <= 1);
      if (at >= 0) assert.ok(F.FISH_PL[s].some(x => x.at === at), `lux ${lux}, k ${k}, Form ${s}: Feld ${at} gültig`);
    }
  }
  // mehr Versuche oder mehr Luxus-Truhen können die Chance nie verschlechtern
  for (const lux of [0, 1, 2, 3]) for (let k = 2; k <= 10; k++) {
    const a = F.FISH_OPEN[lux]?.[k - 1]?.p, b = F.FISH_OPEN[lux]?.[k]?.p;
    if (a != null && b != null) assert.ok(b >= a - 1e-9, `lux ${lux}: k ${k - 1}→${k}`);
  }
  for (let k = 1; k <= 10; k++) for (const lux of [1, 2, 3]) {
    const a = F.FISH_OPEN[lux - 1]?.[k]?.p, b = F.FISH_OPEN[lux]?.[k]?.p;
    if (a != null && b != null) assert.ok(b >= a - 1e-9, `k ${k}: lux ${lux - 1}→${lux}`);
  }
});

test("Tabelle FISH_AFTER1 stimmt stichprobenartig mit der exakten Rechnung überein", { timeout: 240000 }, () => {
  const mask = Number(Object.keys(F.FISH_AFTER1)[0]);
  const S = FULL & ~mask;
  // Standard: eine Form (ca. 10 s). Vollständiger, langsamer Abgleich: FISH_EXACT_ALL=1 npm …
  for (const s of process.env.FISH_EXACT_ALL ? [1, 2, 3, 4, 5, 6] : [1]) {
    const [at, p] = F.FISH_AFTER1[mask][s];
    const cands = [{ mask: 0, at: -1 }, ...F.FISH_PL[s].filter(x => (x.mask & S) === x.mask)];
    const vals = cands.map(c => ({ at: c.at, v: F.fishP(S & ~c.mask, 8, 0) }));
    const best = Math.max(...vals.map(x => x.v));
    const chosen = vals.find(x => x.at === at);
    assert.ok(chosen, `Form ${s}: empfohlene Lage ${at} ist erlaubt`);
    assert.ok(Math.abs(best - p) < 1e-5, `Form ${s}: Tabelle ${p} = exakt ${best.toFixed(5)}`);
    assert.ok(Math.abs(chosen.v - best) < 1e-5, `Form ${s}: Empfehlung ist optimal`);
  }
});

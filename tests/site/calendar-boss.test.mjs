/* DEV-01b – Eventkalender (js/calendar.js, js/calendar-data.js) und Boss-Timer (js/events.js)
   Die Spielannahmen selbst (Rhythmus, Spawnraster, Serverzeit) sind laut DEV-01a
   noch zu bestätigen; diese Tests sichern nur die Rechenlogik gegen Regressionen. */
import test from "node:test";
import assert from "node:assert/strict";
import { loadScripts } from "./load-scripts.mjs";

const S = loadScripts(["js/i18n.js", "js/events.js", "js/calendar-data.js", "js/calendar.js"]);
const DAY = 86400000;

test("Kalender: Daten verweisen nur auf bekannte Eventtypen, Tage 0–27", () => {
  for (const [type, sd, st, ed, et] of S.EVENT_CYCLE) {
    assert.ok(S.EVENT_TYPES[type], `Typ ${type} bekannt`);
    assert.ok(sd >= 0 && sd <= 27, `${type}: Starttag ${sd}`);
    if (st === "1h") continue;
    assert.match(st, /^\d{2}:\d{2}$/); assert.match(et, /^\d{2}:\d{2}$/);
    assert.ok(ed >= sd && ed <= 27 + 7, `${type}: Endtag ${ed}`);
    const start = sd * 1440 + +st.slice(0, 2) * 60 + +st.slice(3), end = ed * 1440 + +et.slice(0, 2) * 60 + +et.slice(3);
    assert.ok(end > start, `${type}: Ende nach Start`);
  }
  assert.equal(new Date(S.calParse(S.CYCLE_START)).getUTCDay(), 1, "Zyklus beginnt an einem Montag");
});

test("Kalender: 28-Tage-Rhythmus wiederholt sich exakt", () => {
  const a = S.calParse("2026-11-02"), b = a + 28 * DAY;
  const x = S.cycleOccurrences(a, a + 28 * DAY - 1).filter(o => o.start >= a).map(o => [o.type, o.start - a, o.end - o.start]);
  const y = S.cycleOccurrences(b, b + 28 * DAY - 1).filter(o => o.start >= b).map(o => [o.type, o.start - b, o.end - o.start]);
  assert.equal(JSON.stringify(y), JSON.stringify(x));
});

test("Kalender: Puzzle-Termine im Dezember 2026 (laut Daten, nicht spielseitig bestätigt)", () => {
  const from = S.calParse("2026-12-01"), to = S.calParse("2026-12-31 23:59");
  const days = S.cycleOccurrences(from, to).filter(o => o.type === "puzzle").map(o => new Date(o.start).toISOString().slice(0, 10));
  assert.equal(JSON.stringify(days), JSON.stringify(["2026-12-12", "2026-12-26"]));
});

test("Kalender: Zeitraumfilter liefert nur überlappende Termine, sortiert", () => {
  const from = S.calParse("2026-12-18"), to = from + DAY - 1;
  const occ = S.occurrences(from, to);
  assert.ok(occ.length > 0);
  for (const o of occ) assert.ok(o.end >= from && o.start <= to, o.key);
  assert.equal(new Set(occ.map(o => o.key)).size, occ.length, "keine doppelten Termine");
  // Sortierung wie occurrences(): Saison vor Event, Ganztägiges vor 1-Std.-Events, dann Startzeit
  const rank = o => [o.kind === "season" ? 0 : 1, o.hour ? 1 : 0, o.start];
  for (let i = 1; i < occ.length; i++) {
    const a = rank(occ[i - 1]), b = rank(occ[i]);
    const cmp = a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    assert.ok(cmp <= 0, `Reihenfolge ${occ[i - 1].key} vor ${occ[i].key}`);
  }
});

test("calParse", () => {
  assert.equal(S.calParse("2026-12-18"), Date.UTC(2026, 11, 18));
  assert.equal(S.calParse("2026-12-18 20:15"), Date.UTC(2026, 11, 18, 20, 15));
});

test("Boss-Timer: Raster, nächster Spawn und Tageswechsel", () => {
  for (const s of S.BOSS_SCHEDULES) {
    assert.ok(s.id && s.every > 0, `${s.id}: Intervall`);
    const slots = S.daySlots(s);
    assert.ok(slots.length >= 1);
    assert.equal(slots[0], S.parseHHMM(s.start));
    for (let i = 1; i < slots.length; i++) assert.equal(slots[i] - slots[i - 1], s.every * 60);
    // genau auf einem Spawn → der nächste kommt (nicht 0 Sekunden)
    const n = S.nextSpawn(s, slots[0]);
    assert.ok(n.inSec > 0);
    // nach dem letzten Spawn des Tages → erster Spawn des Folgetags
    const last = slots[slots.length - 1];
    const w = S.nextSpawn(s, last + 1);
    assert.equal(w.atSec, slots[0]);
    assert.equal(w.inSec, 86400 - (last + 1) + slots[0]);
    // drei kommende Zeiten sind gültige Spawnzeiten
    for (const t of S.upcomingTimes(s, last - 1, 3)) assert.ok(slots.includes(t), `${s.id}: ${t}`);
  }
  assert.equal(new Set(S.BOSS_SCHEDULES.map(s => s.id)).size, S.BOSS_SCHEDULES.length, "eindeutige IDs");
});

test("Boss-Timer: Countdown-Format", () => {
  assert.equal(typeof S.fmtCountdown(0), "string");
  assert.match(S.fmtClock(13 * 3600 + 5 * 60), /13:05/);
});

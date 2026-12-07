/* QA-Pipeline (REL-02): wertet die TAP-Berichte aus und bricht ab, wenn
   - ein Test fehlschlägt oder abgebrochen wurde,
   - ein Test übersprungen (skip) oder als todo markiert ist,
   - die Zähler nicht zusammenpassen (tests = pass + fail + cancelled + skipped + todo, pass = tests),
   - die gelaufenen Tests nicht exakt dem eingecheckten Inventar entsprechen (tests/ci-inventory.json):
     fehlende, zusätzliche oder ausgetauschte Tests fallen auf, auch bei gleicher Anzahl,
   - der geprüfte Commit nicht dem erwarteten entspricht (Umgebungsvariable EXPECTED_SHA, falls gesetzt).
   Schreibt eine Zusammenfassung mit geprüftem Commit (GITHUB_STEP_SUMMARY bzw. stdout).

   Aufruf:          node tests/ci-check.mjs unit=<tap-datei> e2e=<tap-datei>
   Inventar neu:    node tests/ci-check.mjs --write-inventory unit=<tap-datei> e2e=<tap-datei>
                    (nach Hinzufügen/Umbenennen von Tests; die Änderung ist im Diff sichtbar und wird mit geprüft) */
import { readFileSync, writeFileSync, appendFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const INVENTORY = new URL("./ci-inventory.json", import.meta.url);
const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8" }).trim(); } catch { return "?"; } };
const write = process.argv.includes("--write-inventory");
const args = process.argv.slice(2).filter(a => !a.startsWith("--"));

/* Alle Testpunkte (Tests und describe-Blöcke) als „Ebene:Name“, sortiert; Ebene aus der TAP-Einrückung (4 Leerzeichen). */
export function testPoints(tap) {
  return [...tap.matchAll(/^( *)(?:not )?ok \d+ - (.*?)(?: # (?:SKIP|TODO)\b.*)?$/gm)]
    .map(m => `${m[1].length / 4}:${m[2]}`).sort();
}
function multisetDiff(a, b) {   // Elemente aus a, die in b fehlen (mit Vielfachheit)
  const rest = new Map(); for (const x of b) rest.set(x, (rest.get(x) || 0) + 1);
  const out = []; for (const x of a) { const n = rest.get(x) || 0; if (n) rest.set(x, n - 1); else out.push(x); }
  return out;
}

const inventory = existsSync(INVENTORY) ? JSON.parse(readFileSync(INVENTORY, "utf8")) : {};
const rows = [], problems = [], newInventory = {};
for (const arg of args) {
  const [name, file] = arg.split("=");
  if (!existsSync(file)) { problems.push(`${name}: Bericht ${file} fehlt (Testlauf nicht beendet?)`); rows.push([name, "–", "–", "–", "–", "–"]); continue; }
  const tap = readFileSync(file, "utf8");
  const num = k => { const m = tap.match(new RegExp(`^# ${k} (\\d+)$`, "m")); return m ? +m[1] : NaN; };
  const r = { tests: num("tests"), pass: num("pass"), fail: num("fail"), cancelled: num("cancelled"), skipped: num("skipped"), todo: num("todo") };
  const points = testPoints(tap);
  newInventory[name] = points;
  const expected = inventory[name];
  rows.push([name, r.tests, r.pass, r.fail + r.cancelled, r.skipped + r.todo, expected ? expected.length : "–", points.length]);
  if (Object.values(r).some(Number.isNaN)) { problems.push(`${name}: Zusammenfassung unvollständig`); continue; }
  if (r.tests !== r.pass + r.fail + r.cancelled + r.skipped + r.todo) problems.push(`${name}: Zähler widersprüchlich (tests ${r.tests} ≠ pass ${r.pass} + fail ${r.fail} + cancelled ${r.cancelled} + skipped ${r.skipped} + todo ${r.todo})`);
  if (r.fail || r.cancelled) problems.push(`${name}: ${r.fail} fehlgeschlagen, ${r.cancelled} abgebrochen`);
  if (r.skipped || r.todo) {
    const names = [...tap.matchAll(/^\s*ok \d+ - (.*?) # (?:SKIP|TODO)\b(.*)$/gm)].map(m => `„${m[1]}“${m[2]}`);
    problems.push(`${name}: ${r.skipped} übersprungen, ${r.todo} todo – ${names.join("; ")}`);
  }
  if (r.pass !== r.tests) problems.push(`${name}: nur ${r.pass} von ${r.tests} Tests bestanden`);
  if (/^ *not ok \d+ - /m.test(tap)) problems.push(`${name}: Bericht enthält „not ok“`);
  if (write) continue;
  if (!expected) { problems.push(`${name}: kein Inventar in tests/ci-inventory.json`); continue; }
  const missing = multisetDiff(expected, points), extra = multisetDiff(points, expected);
  if (missing.length) problems.push(`${name}: ${missing.length} erwartete Tests fehlen – ${missing.map(x => "„" + x + "“").join("; ")}`);
  if (extra.length) problems.push(`${name}: ${extra.length} Tests nicht im Inventar – ${extra.map(x => "„" + x + "“").join("; ")}`);
}

const head = sh("git", ["rev-parse", "HEAD"]);
if (process.env.EXPECTED_SHA && process.env.EXPECTED_SHA !== head) problems.push(`geprüfter Commit ${head} ≠ erwarteter ${process.env.EXPECTED_SHA}`);

if (write) {
  if (problems.length) { console.error("Inventar nicht geschrieben:\n- " + problems.join("\n- ")); process.exit(1); }
  writeFileSync(INVENTORY, JSON.stringify(newInventory, null, 1) + "\n");
  console.log("Inventar geschrieben: " + Object.entries(newInventory).map(([k, v]) => `${k} ${v.length}`).join(", "));
  process.exit(0);
}

const chromium = "Chromium " + sh("node", ["-e", "require('playwright').chromium.launch().then(async b=>{console.log(b.version());await b.close()})"]);
const out = [
  `## QA-Ergebnis für \`${head}\``,
  "",
  `Commit: ${sh("git", ["log", "-1", "--format=%h %s"])}  `,
  process.env.EXPECTED_SHA ? `Erwarteter Commit (PR-Head): \`${process.env.EXPECTED_SHA}\` – ${process.env.EXPECTED_SHA === head ? "übereinstimmend" : "**abweichend**"}  ` : "Erwarteter Commit: nicht vorgegeben (manueller Lauf)  ",
  `Node ${process.version} · Playwright ${sh("node", ["-p", "require('playwright/package.json').version"])} · ${chromium}`,
  "",
  "| Suite | Tests | bestanden | fehlgeschlagen | übersprungen/todo | Inventar (Testpunkte) | gelaufen (Testpunkte) |",
  "|---|---|---|---|---|---|---|",
  ...rows.map(r => `| ${r.join(" | ")} |`),
  "",
  problems.length ? "### ❌ Nicht bestanden\n" + problems.map(p => "- " + p).join("\n") : "### ✅ Alle Tests bestanden, keine übersprungen, Inventar vollständig",
  ""
].join("\n");
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out + "\n");
console.log(out);
process.exit(problems.length ? 1 : 0);

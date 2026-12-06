/* QA-Pipeline (REL-02): wertet die TAP-Berichte aus und bricht ab, wenn
   - ein Test fehlschlägt oder abgebrochen wurde,
   - ein Test übersprungen (skip) oder als todo markiert ist,
   - weniger Tests liefen als erwartet (z. B. eine Datei fehlt im Skript).
   Schreibt eine Zusammenfassung mit geprüftem Commit (GITHUB_STEP_SUMMARY bzw. stdout).
   Aufruf: node tests/ci-check.mjs <name>=<tap-datei>:<mindestanzahl> … */
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8" }).trim(); } catch { return "?"; } };
const rows = [], problems = [];
for (const arg of process.argv.slice(2)) {
  const [name, rest] = arg.split("=");
  const [file, min] = rest.split(":");
  if (!existsSync(file)) { problems.push(`${name}: Bericht ${file} fehlt (Testlauf nicht beendet?)`); rows.push([name, "–", "–", "–", "–", "–"]); continue; }
  const tap = readFileSync(file, "utf8");
  const num = k => { const m = tap.match(new RegExp(`^# ${k} (\\d+)$`, "m")); return m ? +m[1] : NaN; };
  const r = { tests: num("tests"), pass: num("pass"), fail: num("fail"), cancelled: num("cancelled"), skipped: num("skipped"), todo: num("todo") };
  rows.push([name, r.tests, r.pass, r.fail + r.cancelled, r.skipped + r.todo, min]);
  if (Object.values(r).some(Number.isNaN)) problems.push(`${name}: Zusammenfassung unvollständig`);
  if (r.fail || r.cancelled) problems.push(`${name}: ${r.fail} fehlgeschlagen, ${r.cancelled} abgebrochen`);
  if (r.skipped || r.todo) {
    const names = [...tap.matchAll(/^\s*ok \d+ - (.*?) # (?:SKIP|TODO)\b(.*)$/gm)].map(m => `„${m[1]}“${m[2]}`);
    problems.push(`${name}: ${r.skipped} übersprungen, ${r.todo} todo – ${names.join("; ")}`);
  }
  if (r.tests < +min) problems.push(`${name}: nur ${r.tests} Tests, erwartet mindestens ${min}`);
}

const chromium = "Chromium " + sh("node", ["-e", "require('playwright').chromium.launch().then(async b=>{console.log(b.version());await b.close()})"]);
const out = [
  `## QA-Ergebnis für \`${sh("git", ["rev-parse", "HEAD"])}\``,
  "",
  `Commit: ${sh("git", ["log", "-1", "--format=%h %s"])}  `,
  `Node ${process.version} · Playwright ${sh("node", ["-p", "require('playwright/package.json').version"])} · ${chromium}`,
  "",
  "| Suite | Tests | bestanden | fehlgeschlagen | übersprungen/todo | Mindestanzahl |",
  "|---|---|---|---|---|---|",
  ...rows.map(r => `| ${r.join(" | ")} |`),
  "",
  problems.length ? "### ❌ Nicht bestanden\n" + problems.map(p => "- " + p).join("\n") : "### ✅ Alle Tests bestanden, keine übersprungen",
  ""
].join("\n");
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out + "\n");
console.log(out);
process.exit(problems.length ? 1 : 0);

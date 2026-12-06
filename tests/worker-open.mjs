/* NUR FÜR TESTS – NIEMALS DEPLOYEN.
   Für die Funktionstests der Formular-Bausteine (Felder, Dateien, Nachrichtenaufbau):
   Lädt eine KOPIE des Workers, in der alle Formulare auf access "public" stehen und
   feedback auch ohne Turnstile-Secret annimmt. Diese Tests sind KEINE Zugangstests.
   Die Kopie entsteht zur Laufzeit im Temp-Verzeichnis des Systems (nie im Repository)
   und trägt einen Warnkopf. Der echte Worker (worker/forms-worker.js) bleibt unverändert;
   seine Zugangsregeln prüft tests/forms-access.test.mjs gegen das Original. */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const src = readFileSync(new URL("../worker/forms-worker.js", import.meta.url), "utf8");
const re = /access: "(?:disabled|freund)", /g;
const count = (src.match(re) || []).length;
if (count !== 6) throw new Error("worker-open: erwartet 6 nicht öffentliche Formulare, gefunden " + count);
const dir = mkdtempSync(join(tmpdir(), "o2h-worker-"));
const file = join(dir, "forms-worker-open.js");
if ((src.match(/captcha: true, /g) || []).length !== 1) throw new Error("worker-open: erwartet genau ein captcha-Formular");
const BANNER = "/* TESTKOPIE (tests/worker-open.mjs) – alle Formulare offen, ohne Bot-Schutz-Pflicht. NIEMALS DEPLOYEN. */\n";
writeFileSync(file, BANNER + src.replace(re, 'access: "public", ').replace("captcha: true, ", ""));
export const OPEN_COPY = file;
const worker = (await import(pathToFileURL(file).href)).default;
export default worker;

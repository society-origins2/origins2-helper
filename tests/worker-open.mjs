/* Für die bestehenden Funktionstests der Formular-Bausteine:
   Lädt eine KOPIE des Workers, in der alle Formulare auf access "public"
   stehen. Der echte Worker (worker/forms-worker.js) bleibt unverändert;
   seine Zugangsregeln prüft tests/forms-access.test.mjs. */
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
writeFileSync(file, src.replace(re, 'access: "public", '));
const worker = (await import(pathToFileURL(file).href)).default;
export default worker;

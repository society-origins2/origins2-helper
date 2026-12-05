/* Prüft die Live-Einstellungen in js/forms-api.js, bevor sie gemergt werden.
   Hintergrund: Im Worker ist TURNSTILE_SECRET gesetzt. Ohne Site-Key würde dort
   jede Sendung abgelehnt (403 captcha) – die Worker-Adresse darf darum nur
   zusammen mit dem Turnstile-Site-Key live gehen (Anleitung Schritt 5 und 7). */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const src = await readFile(new URL("../js/forms-api.js", import.meta.url), "utf8");
const get = name => (src.match(new RegExp(`^const ${name} = "([^"]*)";`, "m")) || [])[1];
const url = get("FORMS_API_URL"), key = get("FORMS_TURNSTILE_SITEKEY");

test("Einstellungen sind lesbar", () => {
  assert.equal(typeof url, "string");
  assert.equal(typeof key, "string");
});

test("Worker-Adresse: https, *.workers.dev, ohne Pfad und ohne / am Ende", { skip: !url && "keine Worker-Adresse eingetragen" }, () => {
  const u = new URL(url);
  assert.equal(u.protocol, "https:");
  assert.match(u.hostname, /^[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/);
  assert.equal(url, u.origin, "nur die Adresse, ohne Pfad oder / am Ende");
});

test("Worker-Adresse nur zusammen mit Turnstile-Site-Key", { skip: !url && "keine Worker-Adresse eingetragen" }, () => {
  assert.ok(key, "FORMS_TURNSTILE_SITEKEY fehlt – mit gesetztem TURNSTILE_SECRET würden alle Formulare abgelehnt");
});

test("Site-Key ist ein öffentlicher Key, kein Test- oder Secret-Key", { skip: !key && "kein Site-Key eingetragen" }, () => {
  assert.match(key, /^0x[0-9A-Za-z_-]{10,}$/, "Site-Keys beginnen mit 0x");
  assert.ok(!/^[123]x0{10,}/.test(key), "Cloudflare-Testschlüssel nicht live verwenden");
});

test("keine Discord-Webhooks oder Secrets in der Seite", () => {
  assert.ok(!/discord(app)?\.com\/api\/webhooks/i.test(src));
  assert.ok(!/TURNSTILE_SECRET\s*=/.test(src));
});
